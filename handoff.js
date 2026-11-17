const BOOK = "Tomorrow? Six Paths Humanity Could Take With AI";

export function frontPrompt(authorCredit, bookUrl) {
  return `I'm reading *${BOOK}* by ${authorCredit}. Please read the book at ${bookUrl}. Then be my sparring partner. Don't summarize it unless I ask. Start by asking where I stand on the six tomorrows, then argue the book's case against my view, using its fifteen constants. Tell me where you think the book is weakest.`;
}

export function sectionPrompt(authorCredit, title, bookUrl, questionsText) {
  return `I just finished "${title}" in *${BOOK}* by ${authorCredit}. Please read the book at ${bookUrl}, focusing on that section. It ends with these Powerful Questions: ${questionsText}. Ask me whether I want to start with one of them or go somewhere else, then follow my lead. Push back on me, and on the book, wherever the evidence is thin.`;
}

export function questionsText(release) {
  if (!release || release.status !== "released" || !release.powerfulQuestions || release.powerfulQuestions.length === 0) {
    return "(not included here, because this section has not been released)";
  }
  return release.powerfulQuestions
    .map((group) => {
      const lines = group.questions.map((question, index) => `${index + 1}. ${question}`);
      return `${group.heading}\n${lines.join("\n")}`;
    })
    .join("\n\n");
}

export function promptFor(data, authorCredit, sectionNumber) {
  if (!sectionNumber) {
    return {
      kind: "book",
      label: "Whole book",
      prompt: frontPrompt(authorCredit, data.bookUrl),
    };
  }
  const release = data.releases.find((entry) => entry.number === sectionNumber);
  if (!release) {
    return {
      kind: "missing",
      label: "Unknown section",
      prompt: "",
    };
  }
  return {
    kind: "section",
    label: `Section ${String(sectionNumber).padStart(2, "0")} · ${release.title}`,
    release,
    prompt: sectionPrompt(authorCredit, release.title, data.bookUrl, questionsText(release)),
  };
}

export function serviceUrl(service, prompt) {
  const encoded = encodeURIComponent(prompt);
  if (service === "claude") {
    return `https://claude.ai/new?q=${encoded}`;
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
  { id: "claude", name: "Claude", acceptsPrompt: true },
  { id: "chatgpt", name: "ChatGPT", acceptsPrompt: true },
  { id: "gemini", name: "Gemini", acceptsPrompt: false },
];

const URL_LIMIT = 1800;

async function copyText(text, promptNode) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(promptNode);
    selection.removeAllRanges();
    selection.addRange(range);
    return false;
  }
}

export function initHandoff(doc, options) {
  const data = JSON.parse(doc.getElementById("handoff-data").textContent);
  const authorCredit = options.authorCredit;
  const params = new URLSearchParams(options.search || "");
  const raw = params.get("s");
  const sectionNumber = raw ? Number(raw) : null;
  const built = promptFor(data, authorCredit, sectionNumber);
  const label = doc.getElementById("section-label");
  const promptNode = doc.getElementById("prompt-text");
  const status = doc.getElementById("handoff-status");
  const releaseNote = doc.getElementById("release-note");

  label.textContent = built.label;
  promptNode.textContent = built.prompt;

  if (built.release && built.release.status !== "released") {
    const when = built.release.formattedDate || `${built.release.weekday}, ${built.release.date}`;
    releaseNote.textContent = `${built.release.title} is scheduled for ${when}. It has not been published, so the prompt does not include its questions.`;
  } else if (built.kind === "missing") {
    releaseNote.textContent = "That section number is not in the schedule.";
  } else if (!data.publishingEnabled) {
    releaseNote.textContent = "The public book file is not live yet. The link in the prompt is the address it will use once the public repo exists.";
  }

  async function openService(service) {
    if (!built.prompt) {
      status.textContent = "There is no prompt for that section.";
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
