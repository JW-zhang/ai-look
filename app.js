const PALETTE = ["#b96d6b", "#658a78", "#566e94", "#a57b4c", "#8f6e9d", "#b48066", "#728a9b", "#92786a"];
const segments = [...document.querySelectorAll(".segment")];
const seams = [...document.querySelectorAll(".paper-seam")];
const dots = document.querySelector("#lookDots");
const label = document.querySelector("#matchLabel");
const soundToggle = document.querySelector("#soundToggle");
const journalSwitcher = document.querySelector("#journalSwitcher");
const lookCountLabel = document.querySelector("#lookCountLabel");
const books = [];
const bookOffsets = [];
const bookGenerations = [];
let journals = [];
let activeJournalIndex = -1;
let soundEnabled = true;
let audioContext;
let switchingJournal = false;

function activeJournal() {
  return journals[activeJournalIndex];
}

function lookForPage(page, journal = activeJournal(), offset = 0) {
  return (page - 1 + offset) % journal.images.length;
}

function pageCount(journal) {
  return journal.images.length * 5;
}

function initialPage(journal) {
  return journal.images.length + 1;
}

function imagePath(journal, look) {
  return `${journal.basePath}/${journal.images[look]}`;
}

function applyCuts(journal) {
  const root = document.documentElement;
  root.style.setProperty("--cut-neck", `${journal.cuts.neck}px`);
  root.style.setProperty("--cut-hip", `${journal.cuts.hip}px`);
  root.style.setProperty("--cut-ankle", `${journal.cuts.ankle}px`);
  root.style.setProperty("--offset-neck", `${-journal.cuts.neck}px`);
  root.style.setProperty("--offset-hip", `${-journal.cuts.hip}px`);
  root.style.setProperty("--offset-ankle", `${-journal.cuts.ankle}px`);
}

function renderMeta() {
  const journal = activeJournal();
  if (!journal) return;

  seams.forEach((seam, index) => {
    seam.classList.toggle("visible", journal.state[index] !== journal.state[index + 1]);
  });

  dots.innerHTML = journal.state
    .map((look, index) => (
      `<span class="look-dot" style="--dot-color:${PALETTE[look % PALETTE.length]};--tilt:${index % 2 ? "3deg" : "-3deg"}">${look + 1}</span>`
    ))
    .join("");

  const allMatched = journal.state.every((look) => look === journal.state[0]);
  label.textContent = allMatched ? `${journal.name} · 0${journal.state[0] + 1}` : `${journal.name} · MIX`;
  lookCountLabel.textContent = `${journal.images.length} LOOKS`;
}

function renderJournalSwitcher() {
  journalSwitcher.innerHTML = journals
    .map((journal, index) => (
      `<button class="journal-tab${index === activeJournalIndex ? " active" : ""}" type="button" data-journal="${index}">${journal.name}</button>`
    ))
    .join("");

  journalSwitcher.querySelectorAll(".journal-tab").forEach((button) => {
    button.addEventListener("click", () => switchJournal(Number(button.dataset.journal)));
  });
}

function paperSound() {
  if (!soundEnabled) return;
  const AudioContextClass = window.AudioContext || window["webkitAudioContext"];
  audioContext ||= new AudioContextClass();
  const now = audioContext.currentTime;
  const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.1, audioContext.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < data.length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
  }

  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 1050;
  gain.gain.value = 0.05;
  source.connect(filter).connect(gain).connect(audioContext.destination);
  source.start(now);
}

function createPages(book, journal, offset) {
  const fragment = document.createDocumentFragment();

  for (let page = 1; page <= pageCount(journal); page += 1) {
    const look = lookForPage(page, journal, offset);
    const sheet = document.createElement("span");
    sheet.className = "turn-sheet";
    sheet.style.setProperty("--figure-art", `url("${imagePath(journal, look)}")`);
    fragment.appendChild(sheet);
  }

  book.appendChild(fragment);
}

function initBook(segment, index, journal) {
  const book = segment.querySelector(".turn-book");
  const $book = window.jQuery(book);
  const startPage = initialPage(journal);
  const offset = journal.state[index];
  const generation = Symbol(journal.id);
  bookGenerations[index] = generation;
  createPages(book, journal, offset);

  $book.turn({
    width: 300,
    height: segment.clientHeight,
    display: "single",
    autoCenter: false,
    elevation: 50,
    duration: 850,
    gradients: true,
    acceleration: true,
    page: startPage,
    pages: pageCount(journal),
    when: {
      turning() {
        segment.dataset.busy = "true";
        segment.classList.add("is-turning");
        paperSound();
      },
      turned(_event, page) {
        if (switchingJournal || bookGenerations[index] !== generation) return;
        journal.pages[index] = page;
        journal.state[index] = lookForPage(page, journal, offset);
        segment.dataset.page = String(page);
        segment.dataset.look = String(journal.state[index]);
        segment.dataset.busy = "false";
        segment.classList.remove("is-turning");
        if (journal === activeJournal()) renderMeta();
      },
    },
  });

  segment.dataset.page = String(startPage);
  segment.dataset.look = String(journal.state[index]);
  segment.dataset.busy = "false";
  books[index] = $book;
  bookOffsets[index] = offset;
}

function destroyBooks() {
  books.forEach((book, index) => {
    if (!book) return;
    bookGenerations[index] = null;
    try {
      book.turn("destroy");
    } catch (_error) {
      // The book may already be detached after a fast journal switch.
    }
    segments[index].querySelector(".turn-book").replaceChildren();
    segments[index].classList.remove("is-turning");
    segments[index].dataset.busy = "false";
  });
  books.length = 0;
  bookOffsets.length = 0;
  bookGenerations.length = 0;
}

function switchJournal(index) {
  if (index === activeJournalIndex || segments.some((segment) => segment.dataset.busy === "true")) return;
  switchingJournal = true;

  if (activeJournalIndex >= 0) {
    const previousJournal = activeJournal();
    const savedState = [...previousJournal.state];
    destroyBooks();
    previousJournal.state = savedState;
  }

  activeJournalIndex = index;
  const journal = activeJournal();
  applyCuts(journal);
  segments.forEach((segment, segmentIndex) => initBook(segment, segmentIndex, journal));
  switchingJournal = false;
  renderJournalSwitcher();
  renderMeta();
}

function addCornerControls(segment, index) {
  const controls = [
    { direction: "previous", className: "turn-corner-prev", label: "向前翻页" },
    { direction: "next", className: "turn-corner-next", label: "向后翻页" },
  ];

  controls.forEach(({ direction, className, label: controlLabel }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `turn-corner ${className}`;
    button.setAttribute("aria-label", controlLabel);
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      books[index]?.turn(direction);
    });
    segment.appendChild(button);
  });
}

function turnToLook(index, targetLook) {
  const journal = activeJournal();
  const book = books[index];
  if (!book || segments[index].dataset.busy === "true") return;

  const currentPage = book.turn("page");
  const currentLook = lookForPage(currentPage, journal, bookOffsets[index]);
  const count = journal.images.length;
  const totalPages = pageCount(journal);
  let delta = (targetLook - currentLook + count) % count;
  if (delta === 0) return;

  let targetPage = currentPage + delta;
  if (targetPage > totalPages) targetPage = currentPage - (count - delta);
  book.turn("page", targetPage);
}

function installInteractions() {
  segments.forEach((segment, index) => {
    addCornerControls(segment, index);
    segment.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      books[index]?.turn(event.key === "ArrowLeft" ? "previous" : "next");
    });
  });

  document.querySelector("#mixButton").addEventListener("click", () => {
    const journal = activeJournal();
    journal.state.forEach((look, index) => {
      let target = Math.floor(Math.random() * journal.images.length);
      if (target === look) target = (target + index + 1) % journal.images.length;
      window.setTimeout(() => turnToLook(index, target), index * 120);
    });
  });

  document.querySelector("#resetButton").addEventListener("click", () => {
    activeJournal().state.forEach((look, index) => {
      if (look !== 0) window.setTimeout(() => turnToLook(index, 0), index * 90);
    });
  });

  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  });
}

async function bootstrap() {
  const response = await fetch("./assets/journals.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Failed to load journals: ${response.status}`);
  journals = await response.json();
  journals.forEach((journal) => {
    journal.state = [0, 0, 0, 0];
    journal.pages = Array(4).fill(initialPage(journal));
  });

  installInteractions();
  const defaultJournalIndex = journals.findIndex((journal) => journal.default);
  switchJournal(defaultJournalIndex >= 0 ? defaultJournalIndex : 0);
}

bootstrap().catch((error) => {
  label.textContent = "手帐加载失败";
  console.error(error);
});
