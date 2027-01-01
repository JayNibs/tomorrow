const BOOK = "Tomorrow? Six Paths Humanity Could Take With AI";

export const SECTION_KEYS = {
  1: "prologue",
  2: "constants",
  3: "weighting",
  4: "merger",
  5: "stewardship",
  6: "divergence",
  7: "agency",
  8: "collapse",
  9: "plateau",
  10: "river",
  11: "bingo",
  12: "controls",
  13: "epilogue",
};

const ALIASES = {
  prologue: 1,
  "01": 1,
  "1": 1,
  constants: 2,
  "the-fifteen-constants": 2,
  "fifteen-constants": 2,
  "chapter-one": 2,
  "02": 2,
  "2": 2,
  weighting: 3,
  tomorrows: 3,
  "six-plausible-tomorrows": 3,
  "six-tomorrows": 3,
  "03": 3,
  "3": 3,
  merger: 4,
  "the-merger": 4,
  "tomorrow-one": 4,
  "04": 4,
  "4": 4,
  stewardship: 5,
  "tomorrow-two": 5,
  "05": 5,
  "5": 5,
  divergence: 6,
  "tomorrow-three": 6,
  "06": 6,
  "6": 6,
  "loss-of-agency": 7,
  agency: 7,
  "tomorrow-four": 7,
  "07": 7,
  "7": 7,
  collapse: 8,
  "tomorrow-five": 8,
  "08": 8,
  "8": 8,
  plateau: 9,
  "tomorrow-six": 9,
  "09": 9,
  "9": 9,
  river: 10,
  "one-river": 10,
  "one-river-not-six-roads": 10,
  "10": 10,
  bingo: 11,
  "11": 11,
  controls: 12,
  "hands-on-the-controls": 12,
  levers: 12,
  "12": 12,
  epilogue: 13,
  "13": 13,
};

export function canonicalSectionKey(sectionNumber) {
  return SECTION_KEYS[sectionNumber] || null;
}

export function resolveSectionNumber(raw) {
  if (raw == null) {
    return null;
  }
  const key = String(raw).trim().toLowerCase();
  if (!key) {
    return null;
  }
  return ALIASES[key] ?? null;
}

export function frontPrompt(authorCredit, bookUrl) {
  return `I'm reading *${BOOK}* by ${authorCredit}. Please read the book at ${bookUrl}. Then be my sparring partner. Don't summarize it unless I ask. Start by asking where I stand on the six tomorrows, then argue the book's case against my view, using its fifteen constants. Tell me where you think the book is weakest.`;
}

export function sectionPrompt(authorCredit, title, bookUrl, questionsText) {
  return `I just finished "${title}" in *${BOOK}* by ${authorCredit}. Please read the book at ${bookUrl}, focusing on that section. It ends with these Powerful Questions: ${questionsText}. Ask me whether I want to start with one of them or go somewhere else, then follow my lead. Push back on me, and on the book, wherever the evidence is thin.`;
}

export function questionsText(release) {
  if (!release || release.status !== "released" || !release.powerfulQuestions || release.powerfulQuestions.length === 0) {
    return "";
  }
  return release.powerfulQuestions
    .map((group) => {
      const lines = group.questions.map((question, index) => `${index + 1}. ${question}`);
      return `${group.heading}\n${lines.join("\n")}`;
    })
    .join("\n\n");
}

export function wholeBookPrompt(data, authorCredit) {
  return {
    kind: "book",
    label: "Whole book",
    prompt: frontPrompt(authorCredit, data.bookUrl),
  };
}

export function promptFor(data, authorCredit, rawSection) {
  const sectionNumber = typeof rawSection === "number" ? rawSection : resolveSectionNumber(rawSection);
  if (!sectionNumber) {
    return wholeBookPrompt(data, authorCredit);
  }
  const release = data.releases.find((entry) => entry.number === sectionNumber);
  if (!release || release.status !== "released") {
    return wholeBookPrompt(data, authorCredit);
  }
  const questions = questionsText(release);
  if (!questions) {
    return {
      kind: "section",
      label: release.title,
      release,
      prompt: frontPrompt(authorCredit, data.bookUrl),
    };
  }
  return {
    kind: "section",
    label: release.title,
    release,
    prompt: sectionPrompt(authorCredit, release.title, data.bookUrl, questions),
  };
}

export function serviceUrl(service, prompt) {
  const encoded = encodeURIComponent(prompt);
  if (service === "claude") {
    return "https://claude.ai/new";
  }
  if (service === "chatgpt") {
    return `https://chatgpt.com/?prompt=${encoded}`;
  }
  if (service === "gemini") {
    return "https://gemini.google.com/app";
  }
  throw new Error(`Unknown service: ${service}`);
}

export const SERVICES = [
  { id: "claude", name: "Claude", acceptsPrompt: false, copyThenOpen: true },
  { id: "chatgpt", name: "ChatGPT", acceptsPrompt: true },
  { id: "gemini", name: "Gemini", acceptsPrompt: false },
];

const URL_LIMIT = 1800;

function selectPrompt(promptNode) {
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(promptNode);
  selection.removeAllRanges();
  selection.addRange(range);
}

function copyWithTextarea(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.setAttribute("aria-hidden", "true");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, area.value.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

async function copyText(text, promptNode) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the textarea copy path.
  }
  if (copyWithTextarea(text)) {
    return true;
  }
  selectPrompt(promptNode);
  return false;
}

export function initHandoff(doc, options) {
  const data = JSON.parse(doc.getElementById("handoff-data").textContent);
  const authorCredit = options.authorCredit;
  const params = new URLSearchParams(options.search || "");
  const built = promptFor(data, authorCredit, params.get("s"));
  const label = doc.getElementById("section-label");
  const promptNode = doc.getElementById("prompt-text");
  const status = doc.getElementById("handoff-status");
  const releaseNote = doc.getElementById("release-note");

  label.textContent = built.label;
  promptNode.textContent = built.prompt;
  releaseNote.textContent = "";

  async function openService(service) {
    if (service.copyThenOpen) {
      window.open(serviceUrl(service.id, built.prompt), "_blank", "noopener");
      const copied = await copyText(built.prompt, promptNode);
      status.textContent = copied
        ? "Prompt copied. Paste it into Claude and send."
        : "Copy the selected prompt, paste it into Claude, and send.";
      return;
    }
    const accepts = service.acceptsPrompt && built.prompt.length <= URL_LIMIT;
    if (!accepts) {
      const copied = await copyText(built.prompt, promptNode);
      status.textContent = copied
        ? `${service.name} does not take a prompt in the link. The prompt is copied. Paste it after the window opens.`
        : `${service.name} does not take a prompt in the link. The prompt above is selected. Copy it, then paste it after the window opens.`;
      window.open(serviceUrl(service.id, built.prompt), "_blank", "noopener");
      return;
    }
    status.textContent = `Opening ${service.name} with the prompt filled in.`;
    window.open(serviceUrl(service.id, built.prompt), "_blank", "noopener");
  }

  for (const service of SERVICES) {
    const button = doc.querySelector(`[data-service="${service.id}"]`);
    button.addEventListener("click", () => {
      openService(service);
    });
  }

  doc.getElementById("copy-prompt").addEventListener("click", async () => {
    const copied = await copyText(built.prompt, promptNode);
    status.textContent = copied ? "Prompt copied." : "Copy the selected prompt.";
  });
}

if (typeof document !== "undefined") {
  initHandoff(document, {
    authorCredit: "Jay Niblick, PsyD",
    search: window.location.search,
  });
}
