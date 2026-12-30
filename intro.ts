import { filmAudio } from "./music";
const script = [
  { start: 1, end: 4, text: "We've kept a seat for you." },
  { start: 5, end: 9, text: "Whether you deserve it, we shall see." },
  {
    start: 10,
    end: 15,
    text: "Before the first episode, guess who the original Traitors will be.",
  },
  {
    start: 16,
    end: 22,
    text: "Then, each night, predict who'll be banished, and who'll be murdered.",
  },
  { start: 23, end: 27, text: "Tap Save picks before the deadline." },
  {
    start: 28,
    end: 33,
    text: "A correct call earns points. A rare one earns you more.",
  },
  {
    start: 34,
    end: 40,
    text: "Feeling brave? Play a chip. The Dagger doubles your reward, if you're right.",
  },
  {
    start: 41,
    end: 47,
    text: "Watching later? Leave the seal intact. Break it when you've caught up.",
  },
  {
    start: 48,
    end: 54,
    text: "Between episodes, play the daily Castle Trials for a trophy of their own.",
  },
  {
    start: 55,
    end: 61,
    text: "In the final, wager on the winning side. Faithful, or Traitors?",
  },
  { start: 62, end: 66, text: "The highest score wins your league." },
  { start: 67, end: 70, text: "One last thing." },
  { start: 71, end: 74, text: "Trust no one." },
];
export function playIntro(read: () => void) {
  const modal = document.createElement("dialog");
  modal.id = "introFilm";
  modal.setAttribute("aria-label", "Trust No One introduction");
  modal.innerHTML = `<video playsinline controls preload="none" aria-label="Trust No One, with captions"></video>
 <div><button class="quiet voice" aria-pressed="false">Device voice off</button><button class="quiet read">How to play</button><button class="quiet skip">Skip</button></div>
 <p hidden>The film couldn’t load. You can still read How to play.</p>`;
  document.body.append(modal);
  const video = modal.querySelector("video")!;
  const button = modal.querySelector<HTMLButtonElement>(".voice")!;
  const synth = window.speechSynthesis;
  button.hidden = !synth;
  let enabled = false,
    last = -1,
    reading = false;
  function silence() {
    if (enabled) synth.cancel();
    last = -1;
  }
  function speak() {
    if (!enabled || video.paused || video.muted || video.seeking) return;
    const t = video.currentTime;
    const i = script.findIndex((line) => t >= line.start && t < line.end);
    if (i < 0 || last === i) return;
    synth.cancel();
    last = i;
    const phrase = new SpeechSynthesisUtterance(script[i].text);
    phrase.lang = "en-GB";
    const voices = synth.getVoices().filter((v) => v.lang === "en-GB");
    phrase.voice =
      voices.find(
        (v) =>
          /Daniel|George|Ryan|Male\b/i.test(v.name) && !/Female/i.test(v.name),
      ) ||
      voices[0] ||
      null;
    phrase.pitch = 0.85;
    synth.speak(phrase);
  }
  button.onclick = () => {
    silence();
    enabled = !enabled;
    button.textContent = enabled ? "Device voice on" : "Device voice off";
    button.setAttribute("aria-pressed", String(enabled));
    video.volume = enabled ? 0.24 : 1;
    speak();
  };
  video.ontimeupdate = speak;
  video.onpause = video.onwaiting = video.onseeking = silence;
  video.onvolumechange = () => (video.muted ? silence() : speak());
  video.onerror = () => {
    modal.querySelector("p")!.hidden = false;
    button.hidden = true;
    video.hidden = true;
  };
  modal.querySelector<HTMLButtonElement>(".read")!.onclick = () => {
    reading = true;
    modal.close();
  };
  modal.querySelector<HTMLButtonElement>(".skip")!.onclick = () =>
    modal.close();
  modal.onclose = () => {
    video.pause();
    silence();
    video.onerror = null;
    video.removeAttribute("src");
    video.load();
    modal.remove();
    filmAudio(false);
    if (reading) read();
  };
  video.onended = () => {
    modal.classList.add("clearing");
    if (
      !modal.animate ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      modal.close();
      return;
    }
    modal.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 850,
      fill: "forwards",
    }).onfinish = () => modal.close();
  };
  modal.showModal();
  filmAudio(true);
  video.muted =
    document.querySelector("#sound")?.getAttribute("aria-pressed") === "false";
  video.src = import.meta.env.BASE_URL + "intro.mp4";
  void video.play().catch(() => {
    /* Native controls allow manual playback. */
  });
}
