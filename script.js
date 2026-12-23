const demo = document.querySelector(".demo");
const controls = [...demo.querySelectorAll("[data-demo-control]")];
const [hotspot] = controls;
const status = document.querySelector("#card-status");
const action = document.querySelector("#card-action");
const slider = document.querySelector("#card-travel");
const stowedImage = demo.querySelector(".demo-image");
const cardImage = demo.querySelector(".demo-card img");
const neutralAlt = stowedImage.alt;

function updateDemo(position) {
  const stowed = position === 0;
  const ejected = position === 100;
  const state = stowed ? "stowed" : ejected ? "ejected" : "moving";
  const message = stowed ? "บัตรอยู่ในช่องเก็บ" : ejected ? "บัตรเลื่อนออก พร้อมหยิบ" : "บัตรเลื่อนออกบางส่วน";

  if (demo.dataset.state !== state) status.textContent = message;
  demo.dataset.state = state;
  demo.style.setProperty("--travel", position / 100);
  slider.value = position;
  slider.setAttribute("aria-valuetext", stowed || ejected ? message : `เลื่อนบัตร ${position} เปอร์เซ็นต์`);
  action.textContent = ejected ? "ดันบัตรกลับ" : "ดีดบัตรออก";
  hotspot.setAttribute("aria-label", action.textContent);
  stowedImage.alt = stowed ? neutralAlt : "บัตรสี่เหลี่ยมสีน้ำเงินเลื่อนออกจากช่องด้านขวาของ proctect";
}

async function prepareDemo() {
  try {
    await Promise.all([stowedImage.decode(), cardImage.decode()]);
  } catch {
    status.textContent = "โหลดภาพสาธิตไม่สำเร็จ ลองเปิดหน้าใหม่";
    return;
  }

  for (const control of controls) {
    control.addEventListener("click", () => {
      demo.removeAttribute("data-scrubbing");
      updateDemo(demo.dataset.state === "ejected" ? 0 : 100);
    });
    control.hidden = false;
  }

  slider.addEventListener("input", () => {
    demo.setAttribute("data-scrubbing", "");
    updateDemo(slider.valueAsNumber);
  });
  slider.closest(".travel-control").hidden = false;
}

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    prepareDemo();
  }, { rootMargin: "280px" });

  observer.observe(demo);
} else {
  prepareDemo();
}

const hero = document.querySelector(".hero");
const fineMotion = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
let tiltFrame = 0;

hero.addEventListener("pointermove", event => {
  if (!fineMotion.matches || event.pointerType === "touch" || tiltFrame) return;
  tiltFrame = requestAnimationFrame(() => {
    const bounds = hero.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    hero.style.setProperty("--tilt-x", `${-y * 5}deg`);
    hero.style.setProperty("--tilt-y", `${x * 6}deg`);
    tiltFrame = 0;
  });
});

hero.addEventListener("pointerleave", () => {
  cancelAnimationFrame(tiltFrame);
  tiltFrame = 0;
  hero.style.removeProperty("--tilt-x");
  hero.style.removeProperty("--tilt-y");
});
