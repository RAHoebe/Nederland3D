"""Generate fixed, offline Chrome reference views with Python Playwright."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

views = {
    "stadsring-zuid": (-338, -393, 119, 38, 18, 0),
    "stadsring-noord": (-338, -393, 120, -141, 21, 0),
    "nieuwe-poort": (-472, -506, 159, 38, 23, 1),
    "kwekersweg": (-558, -897, 102, 17, 40, 1),
    "vu": (-35860, -20065, 875, 18, 49, 10),
    "schiphol": (-43395, -18060, 710, 0, 66, 2),
    "bourtange": (123522, -94881, 255, 12, 52, 2),
}


def capture(output):
    output.mkdir(exist_ok=True, parents=True)
    url = Path("Nederland3D-sim.html").resolve().as_uri()
    with sync_playwright() as pl:
        browser = pl.chromium.launch(
            channel="chrome", headless=True, args=["--enable-unsafe-swiftshader"]
        )
        page = browser.new_page(viewport={"width": 1050, "height": 650}, offline=True)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:300]) if m.type == "error" else None)
        page.add_init_script("""
            const raf = window.requestAnimationFrame.bind(window)
            window.requestAnimationFrame = cb => raf(() => cb(0))
            Date.now = () => Date.UTC(2026, 5, 21, 10)
        """)
        for name, (x, z, d, a, t, h) in views.items():
            # A hash change alone retains the previous place label when time is frozen.
            page.goto("about:blank")
            view = f"{52.154-z/111270},{5.387+x/68430},{d},{a},{t},{h},42"
            page.goto(f"{url}#view={view}&light=day", timeout=90000)
            page.wait_for_selector("#loading", state="hidden", timeout=60000)
            page.wait_for_load_state("networkidle")
            page.evaluate("async()=>{for(let i=0;i<32;i++)await new Promise(requestAnimationFrame)}")
            if errors:
                raise RuntimeError(errors)
            page.screenshot(path=str(output / (name + ".jpg")), quality=90)
            print(name, page.inner_text("#area"), flush=True)
        browser.close()


if __name__ == "__main__":
    capture(Path(sys.argv[1] if len(sys.argv) > 1 else "screenshots/referentie"))
