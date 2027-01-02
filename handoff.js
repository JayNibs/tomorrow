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

function citationBlock(bookUrl) {
  return `Citation: ${bookUrl}`;
}

function textBlock(text) {
  return `-----\n${String(text || "").trimEnd()}\n-----`;
}

export function frontPrompt(authorCredit, data) {
  const bookUrl = typeof data === "string" ? data : data.bookUrl;
  const note = typeof data === "string" ? "" : data.progressNote || "";
  const bookText = typeof data === "string" ? "" : data.bookText || "";
  const parts = [
    `I'm reading *${BOOK}* by ${authorCredit}. The released text is included in full below. Use that text; the link is a citation only. Then be my sparring partner. Don't summarize it unless I ask. Start by asking where I stand on the six tomorrows, then argue the book's case against my view, using its fifteen constants. Tell me where you think the book is weakest.`,
  ];
  if (note) {
    parts.push(note);
  }
  parts.push(citationBlock(bookUrl));
  if (bookText) {
    parts.push(textBlock(bookText));
  }
  return parts.join("\n\n");
}

export function sectionPrompt(authorCredit, title, data, questions, chapterText) {
  const bookUrl = typeof data === "string" ? data : data.bookUrl;
  const note = typeof data === "string" ? "" : data.progressNote || "";
  let lead = `I just finished "${title}" in *${BOOK}* by ${authorCredit}. The full text of that section is included below. Use that text; the link is a citation only.`;
  if (questions) {
    lead += ` It ends with these Powerful Questions: ${questions}. Ask me whether I want to start with one of them or go somewhere else, then follow my lead. Push back on me, and on the book, wherever the evidence is thin.`;
  } else {
    lead += " Ask me what I want to argue about, then follow my lead. Push back on me, and on the book, wherever the evidence is thin.";
  }
  const parts = [lead];
  if (note) {
    parts.push(note);
  }
  parts.push("The rest of the released book is on the site; this message includes this section only.");
  parts.push(citationBlock(bookUrl));
  if (chapterText) {
    parts.push(textBlock(chapterText));
  }
  return parts.join("\n\n");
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
    prompt: frontPrompt(authorCredit, data),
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
  return {
    kind: "section",
    label: release.title,
    release,
    prompt: sectionPrompt(authorCredit, release.title, data, questionsText(release), release.text || ""),
  };
}

export function serviceUrl(service) {
  if (service === "claude") {
    return "https://claude.ai/new";
  }
  if (service === "chatgpt") {
    return "https://chatgpt.com/";
  }
  if (service === "gemini") {
    return "https://gemini.google.com/app";
  }
  throw new Error(`Unknown service: ${service}`);
}

export const SERVICES = [
  { id: "claude", name: "Claude", copyThenOpen: true },
  { id: "chatgpt", name: "ChatGPT", copyThenOpen: true },
  { id: "gemini", name: "Gemini", copyThenOpen: true },
];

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
  releaseNote.textContent = data.progressNote || "";

  async function openService(service) {
    window.open(serviceUrl(service.id), "_blank", "noopener");
    const copied = await copyText(built.prompt, promptNode);
    status.textContent = copied
      ? "Copied. Paste into the chat"
      : "Copy the selected prompt, then paste into the chat.";
  }

  for (const service of SERVICES) {
    const button = doc.querySelector(`[data-service="${service.id}"]`);
    button.addEventListener("click", () => {
      openService(service);
    });
  }

  doc.getElementById("copy-prompt").addEventListener("click", async () => {
    const copied = await copyText(built.prompt, promptNode);
    status.textContent = copied ? "Copied. Paste into the chat" : "Copy the selected prompt.";
  });

  const copyFull = doc.getElementById("copy-full-text");
  if (copyFull) {
    copyFull.addEventListener("click", async () => {
      const copied = await copyText(data.bookText || "", promptNode);
      status.textContent = copied ? "Copied. Paste into the chat" : "Copy the selected text.";
    });
  }
}

if (typeof document !== "undefined") {
  initHandoff(document, {
    authorCredit: "Jay Niblick, PsyD",
    search: window.location.search,
  });
}
