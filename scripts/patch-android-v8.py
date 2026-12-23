#!/usr/bin/env python3
"""Disable V8's optional Wasm signal-based trap optimization in Android builds.

The cross build does not link platform-specific trap-handler sources into
mksnapshot. Both host and target must agree on the fallback configuration.
Apply only to the extracted, verified Node source, never the installed Node.
"""
import re
import sys
from pathlib import Path


def patch_header(path: Path) -> None:
    original = path.read_text(encoding="utf-8")
    support = re.compile(
        r"^([ \t]*#[ \t]*define[ \t]+V8_TRAP_HANDLER_SUPPORTED[ \t]+)"
        r"(true|false|1|0)([ \t]*(?://[^\n]*)?)$", re.MULTILINE
    )
    simulator = re.compile(
        r"^[ \t]*#[ \t]*define[ \t]+V8_TRAP_HANDLER_VIA_SIMULATOR\b[^\n]*$",
        re.MULTILINE
    )
    updated, count = support.subn(r"\g<1>false\g<3>", original)
    updated, sim_count = simulator.subn(
        "// ChessKing Android: signal-based simulator trap handler disabled.", updated
    )
    # Fail closed if the upstream header structure has changed.
    declarations = re.findall(
        r"^[ \t]*#[ \t]*define[ \t]+V8_TRAP_HANDLER_SUPPORTED\b[^\n]*$",
        updated, re.MULTILINE
    )
    if not count or len(declarations) != count or any(
        not support.fullmatch(line) or support.fullmatch(line)[2] != "false"
        for line in declarations
    ) or simulator.search(updated):
        raise ValueError("Unexpected V8 trap-handler header; abort before compiling")
    path.write_text(updated, encoding="utf-8")
    print(f"V8 Android: trap-handler fallback ({count} support definitions, "
          f"{sim_count} simulator definitions disabled).")


if __name__ == "__main__":
    patch_header(Path(sys.argv[1]))
