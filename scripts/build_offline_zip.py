"""Builds Lerch-SOUNDSYSTEM-Offline.zip from the files of the public page and the source of the engine.

usage: python scripts/build_offline_zip.py        (from the root of the repository, after the preview has been promoted)
The zip holds the page, its modules and workers, the two engines in WebAssembly, the source of the engines, and START_LICH.bat,
which serves the folder on http://localhost:8765 (a secure context: AudioWorklet and the workers need one). On localhost the page is the app: nothing is left out.
"""
import io
import sys
import zipfile

PAGE = ["index.html", "lich_engine.js", "lich_engine.wasm", "lich_worklet.js", "lich_dsp.wasm", "loops.js", "fx3d.js", "sound_lab.js",
        "zeta_lab.js", "zeta_lab.wasm", "zeta_lab_ui.js", "zeta_lab_worker.js", "icon.svg", "icon-192.png", "icon-512.png", "manifest.json", "sw.js", "LICENSE_1_0.txt"]
SOURCE = ["src/lich_dsp.cpp", "src/lich_wasm.cpp", "src/lerch_table_fast.hpp", "src/zeta_lab.cpp"]
BAT = "@echo off\r\nstart http://localhost:8765\r\npython -m http.server 8765\r\n"
out = sys.argv[1] if len(sys.argv) > 1 else "Lerch-SOUNDSYSTEM-Offline.zip"
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name in PAGE + SOURCE:
        z.write(name, name)
    z.writestr("START_LICH.bat", BAT)
print("written", out, sum(i.file_size for i in zipfile.ZipFile(out).infolist()), "bytes unpacked,", len(PAGE) + len(SOURCE) + 1, "files")
