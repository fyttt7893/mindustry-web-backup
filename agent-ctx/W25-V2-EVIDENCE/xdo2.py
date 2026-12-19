#!/usr/bin/env python3
"""W25-V2 extended XTEST injector (from W24-R xdo.py).

Usage: DISPLAY=:99 python3 xdo2.py <cmd> ...
  move x y
  click x y [btn]           (default btn=1)
  wheel up|down [n]          (n default 1)
  drag x1 y1 x2 y2 [btn] [steps]   (press btn default 2=middle, interpolated moves, release)
  key <XKeysym name>
"""
import sys, time
from Xlib import display, X, XK

MOTION, KEYPRESS, KEYRELEASE, BTNPRESS, BTNRELEASE = 6, 2, 3, 4, 5

def main():
    d = display.Display()
    cmd = sys.argv[1]

    def move(x, y):
        d.xtest_fake_input(MOTION, 0, 0, X.NONE, int(x), int(y)); d.sync()

    def press(btn):
        d.xtest_fake_input(BTNPRESS, int(btn)); d.sync()

    def release(btn):
        d.xtest_fake_input(BTNRELEASE, int(btn)); d.sync()

    if cmd == 'move':
        move(sys.argv[2], sys.argv[3])
    elif cmd == 'click':
        x, y = int(sys.argv[2]), int(sys.argv[3])
        btn = int(sys.argv[4]) if len(sys.argv) > 4 else 1
        move(x, y); time.sleep(0.03); press(btn); time.sleep(0.06); release(btn)
    elif cmd == 'wheel':
        direction = sys.argv[2]
        n = int(sys.argv[3]) if len(sys.argv) > 3 else 1
        btn = 4 if direction == 'up' else 5
        for _ in range(n):
            press(btn); time.sleep(0.05); release(btn); time.sleep(0.12)
    elif cmd == 'drag':
        x1, y1, x2, y2 = map(int, sys.argv[2:6])
        btn = int(sys.argv[6]) if len(sys.argv) > 6 else 2
        steps = int(sys.argv[7]) if len(sys.argv) > 7 else 12
        move(x1, y1); time.sleep(0.1); press(btn); time.sleep(0.12)
        for i in range(1, steps + 1):
            xi = x1 + (x2 - x1) * i // steps
            yi = y1 + (y2 - y1) * i // steps
            move(xi, yi); time.sleep(0.045)
        time.sleep(0.1); release(btn); time.sleep(0.1)
        move(640, 400)
    elif cmd == 'key':
        name = sys.argv[2]
        ks = getattr(XK, 'XK_' + name, None) or getattr(XK, 'XK_' + name.lower(), None)
        if ks is None:
            raise SystemExit('unknown key ' + name)
        code = d.keysym_to_keycode(ks)
        if code == 0:
            raise SystemExit('no keycode for ' + name)
        d.xtest_fake_input(KEYPRESS, code); d.sync(); time.sleep(0.06)
        d.xtest_fake_input(KEYRELEASE, code); d.sync()
    else:
        raise SystemExit(__doc__)
    print('OK', cmd, *sys.argv[2:])

main()
