#!/usr/bin/env python3
"""Usage: DISPLAY=:99 python3 holdkey.py <KeySym> <seconds>  — hold a key down."""
import sys, time
from Xlib import display, X, XK
d = display.Display()
name = sys.argv[1]; dur = float(sys.argv[2])
ks = getattr(XK, 'XK_' + name, None) or getattr(XK, 'XK_' + name.lower(), None)
if ks is None: raise SystemExit('unknown key ' + name)
code = d.keysym_to_keycode(ks)
if code == 0: raise SystemExit('no keycode for ' + name)
d.xtest_fake_input(2, code); d.sync()
time.sleep(dur)
d.xtest_fake_input(3, code); d.sync()
print('OK held', name, dur)
