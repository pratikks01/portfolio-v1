function setupViewer(link: HTMLAnchorElement, dialog: HTMLDialogElement) {
  const slides = Array.from(
    dialog.querySelectorAll<HTMLImageElement>("[data-photo-slide]"),
  );
  const details = Array.from(
    dialog.querySelectorAll<HTMLElement>("[data-photo-details]"),
  );
  const position = dialog.querySelector<HTMLElement>("[data-photo-position]");
  const previous = dialog.querySelector<HTMLButtonElement>("[data-photo-prev]");
  const next = dialog.querySelector<HTMLButtonElement>("[data-photo-next]");
  const view = dialog.querySelector<HTMLElement>("[data-photo-view]");
  let index = 0;
  let start: { id: number; x: number; y: number } | undefined;

  function load(slide: HTMLImageElement | undefined) {
    if (slide?.dataset.src && !slide.hasAttribute("src"))
      slide.src = slide.dataset.src;
  }

  function show(indexToShow: number) {
    if (indexToShow < 0 || indexToShow >= slides.length) return;
    slides[index].hidden = true;
    details[index].hidden = true;
    index = indexToShow;
    load(slides[index]);
    slides[index].hidden = false;
    details[index].hidden = false;
    if (position)
      position.textContent = `Photo ${index + 1} of ${slides.length}`;
    previous?.setAttribute("aria-disabled", String(index === 0));
    next?.setAttribute("aria-disabled", String(index === slides.length - 1));
    load(slides[index + 1]);
  }

  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return;
    show(0);
    dialog.showModal();
    event.preventDefault();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    start = undefined;
    link.focus({ preventScroll: true });
  });

  if (slides.length < 2) return;
  previous?.addEventListener("click", () => show(index - 1));
  next?.addEventListener("click", () => show(index + 1));
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(index + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
  view?.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !event.isPrimary) {
      start = undefined;
      return;
    }
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  view?.addEventListener("pointercancel", () => {
    start = undefined;
  });
  view?.addEventListener("pointerup", (event) => {
    if (!start || event.pointerId !== start.id) return;
    const x = event.clientX - start.x;
    const y = event.clientY - start.y;
    start = undefined;
    if (Math.abs(x) >= 45 && Math.abs(x) > 1.4 * Math.abs(y)) {
      show(index + (x < 0 ? 1 : -1));
    }
  });
}

export function setupPhotoGallery() {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    "[data-photo-set]",
  )) {
    const dialog = document.querySelector<HTMLDialogElement>(
      `#photo-set-${link.dataset.photoSet}`,
    );
    if (dialog && typeof dialog.showModal === "function")
      setupViewer(link, dialog);
  }
}
