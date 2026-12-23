#!/usr/bin/env bash
# Experimental upstream Node cross-build. Never fetch executable from third-party mirrors.
set -euo pipefail
version=24.24.0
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
./android-configure "$ndk" 26 "$arch"
test -f config.gypi
make -j"${CK_RUNTIME_JOBS:-4}"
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
printf 'Node.js %s | Android API 26 | %s | NDK r28c\n' "$version" "$abi" > "$dest/assets/node-license/runtime-$abi.txt"
(cd "$dest" && sha256sum "jniLibs/$abi/"*.so > "SHA256SUMS-$abi.txt")
