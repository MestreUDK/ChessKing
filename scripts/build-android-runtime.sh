#!/usr/bin/env bash
# Experimental upstream Node cross-build. Never fetch executable from third-party mirrors.
set -euo pipefail
version=24.24.0
script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
abi="${1:?ABI}"
dest="$(realpath -m "${2:?destination}")"
ndk="${ANDROID_NDK_HOME:?Android NDK must be installed}"
case "$abi" in
  arm64-v8a) arch=arm64; triplet=aarch64-linux-android; machine=AArch64;;
  x86_64) arch=x86_64; triplet=x86_64-linux-android; machine='Advanced Micro Devices X86-64';;
  *) echo 'Unsupported ABI'; exit 1;;
esac
toolchain="$ndk/toolchains/llvm/prebuilt/linux-x86_64"
test -x "$toolchain/bin/llvm-readelf"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"
name="node-v$version.tar.xz"
base="https://nodejs.org/dist/v$version"
curl --fail --show-error --silent --location --retry 3 --proto '=https' "$base/$name" -o "$name"
curl --fail --show-error --silent --location --retry 3 --proto '=https' "$base/SHASUMS256.txt" -o SHASUMS256.txt
awk -v n="$name" '$2==n{print;count++} END{if(count!=1)exit 1}' SHASUMS256.txt > expected.sha256
sha256sum -c expected.sha256
tar -xJf "$name"
cd "node-v$version"
# SDK 26 matches the app's minSdk. NDK r28 uses 16 KiB ELF alignment by default.
export PATH="$toolchain/bin:$PATH"
export CC="$toolchain/bin/${triplet}26-clang" CXX="$toolchain/bin/${triplet}26-clang++"
export AR="$toolchain/bin/llvm-ar" RANLIB="$toolchain/bin/llvm-ranlib"
export CC_host=gcc CXX_host=g++ AR_host=ar
export LDFLAGS="${LDFLAGS:-} -Wl,-z,max-page-size=16384"
# Both the host snapshot generator and the eventual Android executable use
# the same safe V8 fallback: explicit Wasm bounds checks, not signal traps.
# The Android GYP recipe omits the platform trap-handler objects.
python3 "$script_dir/patch-android-v8.py" deps/v8/src/trap-handler/trap-handler.h
./android-configure "$ndk" 26 "$arch"
test -f config.gypi
# zlib in the upstream Android ARM64 build calls the legacy NDK
# android_getCpuFeatures API. Its implementation is not part of Bionic.
# Compile the NDK's own implementation and pass the object to GYP target
# links (including openssl-cli), never to host tools such as ICU.
target_ldflags="$LDFLAGS"
if [[ "$abi" == arm64-v8a ]]; then
  cpu_dir="$ndk/sources/android/cpufeatures"
  if [[ ! -f "$cpu_dir/cpu-features.c" || ! -f "$cpu_dir/cpu-features.h" || ! -f "$cpu_dir/NOTICE" ]]; then
    echo "NDK cpufeatures sources not found: $cpu_dir" >&2
    exit 1
  fi
  cpu_obj="$work/ck-android-cpufeatures.o"
  "$CC" -O2 -fPIC -I"$cpu_dir" -c "$cpu_dir/cpu-features.c" -o "$cpu_obj"
  # Fail before the expensive Node build if the missing symbol cannot link.
  cat > "$work/ck-cpu-probe.c" <<'EOF'
#include <cpu-features.h>
int main(void) { return android_getCpuFeatures() == 0; }
EOF
  "$CC" -I"$cpu_dir" "$work/ck-cpu-probe.c" "$cpu_obj" -ldl -o "$work/ck-cpu-probe"
  "$toolchain/bin/llvm-readelf" -h "$work/ck-cpu-probe" | grep -F "$machine"
  target_ldflags="$target_ldflags $cpu_obj -ldl"
  echo 'NDK cpufeatures: ARM64 link probe passed.'
fi
# GNU make propagates this variable to recursive GYP makes; the host linker
# has its own LDFLAGS.host, so the ARM64 object cannot leak into host tools.
make_args=("LDFLAGS.target=$target_ldflags")
if [[ "${CK_RUNTIME_CCACHE:-0}" == 1 ]]; then
  command -v ccache >/dev/null
  export CCACHE_BASEDIR="$work" CCACHE_COMPILERCHECK=content
  make_args+=("CC.target=ccache $CC" "CXX.target=ccache $CXX"
              "CC.host=ccache $CC_host" "CXX.host=ccache $CXX_host")
fi
# Build the previously failing host tool first. This avoids waiting for the
# full target build if the host tool still cannot link.
make -C out BUILDTYPE=Release -j"${CK_RUNTIME_JOBS:-4}" "${make_args[@]}" mksnapshot
test -x out/Release/mksnapshot
echo 'V8 Android: host mksnapshot linked successfully.'
make -j"${CK_RUNTIME_JOBS:-4}" "${make_args[@]}"
node=out/Release/node
test -f "$node"
"$toolchain/bin/llvm-readelf" -h "$node" | grep -F "$machine"
"$toolchain/bin/llvm-readelf" -lW "$node" | grep -F '/system/bin/linker64'
"$toolchain/bin/llvm-readelf" -lW "$node" | python3 -c 'import sys; a=[int(l.split()[-1],16) for l in sys.stdin if l.strip().startswith("LOAD ")]; assert a and min(a)>=16384, "ELF sem alinhamento de 16 KiB"'
mkdir -p "$dest/jniLibs/$abi" "$dest/assets/node-license"
"$toolchain/bin/llvm-strip" --strip-debug "$node" -o "$dest/jniLibs/$abi/libchessking_node.so"
chmod 755 "$dest/jniLibs/$abi/libchessking_node.so"
if "$toolchain/bin/llvm-readelf" -d "$node" | grep -q 'libc++_shared.so'; then
 cp "$toolchain/sysroot/usr/lib/$triplet/libc++_shared.so" "$dest/jniLibs/$abi/"
fi
cp LICENSE "$dest/assets/node-license/LICENSE-$abi.txt"
if [[ "$abi" == arm64-v8a ]]; then
  cp "$cpu_dir/NOTICE" "$dest/assets/node-license/NOTICE-ndk-cpufeatures-$abi.txt"
fi
printf 'Node.js %s | Android API 26 | %s | NDK r28c | V8 explicit Wasm checks\n' "$version" "$abi" > "$dest/assets/node-license/runtime-$abi.txt"
(cd "$dest" && sha256sum "jniLibs/$abi/"*.so > "SHA256SUMS-$abi.txt")
