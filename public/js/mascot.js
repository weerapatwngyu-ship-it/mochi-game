// Mascot "โมจิ" (placeholder name): an original round dumpling-like creature with a leaf sprout.
// Six poses, switched with a CSS class: idle, happy, hurt, attack, win, lose.
// Vector + CSS animation keeps it light; a later version can swap this for a Rive/Spine rig.
window.Mascot = {
  POSES: ["idle", "happy", "hurt", "attack", "win", "lose"],

  svg(pose = "idle", variant = "player") {
    return `
<div class="mascot-wrap variant-${variant}">
  <svg class="mascot pose-${pose}" viewBox="0 0 120 120" role="img" aria-label="ตัวละครโมจิ ท่า ${pose}">
    <ellipse class="m-shadow" cx="60" cy="110" rx="30" ry="5"/>
    <g class="m-bob">
      <path class="m-leaf" d="M60 30 C58 18 50 12 42 12 C46 22 52 28 60 30 Z M60 30 C62 20 70 14 78 16 C74 24 68 29 60 30 Z"/>
      <ellipse class="m-arm m-arm-l" cx="22" cy="78" rx="8" ry="11"/>
      <ellipse class="m-arm m-arm-r" cx="98" cy="78" rx="8" ry="11"/>
      <path class="m-body" d="M20 76 C20 42 40 28 60 28 C80 28 100 42 100 76 C100 98 82 106 60 106 C38 106 20 98 20 76 Z"/>
      <path class="m-belly" d="M38 84 C38 74 48 70 60 70 C72 70 82 74 82 84 C82 96 72 100 60 100 C48 100 38 96 38 84 Z"/>
      <circle class="m-cheek" cx="36" cy="70" r="6"/>
      <circle class="m-cheek" cx="84" cy="70" r="6"/>
      <g class="eyes eyes-normal">
        <circle class="m-eye" cx="45" cy="58" r="6"/><circle class="m-eye" cx="75" cy="58" r="6"/>
        <circle class="m-glint" cx="47" cy="56" r="2"/><circle class="m-glint" cx="77" cy="56" r="2"/>
      </g>
      <g class="eyes eyes-happy">
        <path class="m-line" d="M39 60 Q45 51 51 60"/><path class="m-line" d="M69 60 Q75 51 81 60"/>
      </g>
      <g class="eyes eyes-hurt">
        <path class="m-line" d="M40 53 L50 63 M50 53 L40 63"/><path class="m-line" d="M70 53 L80 63 M80 53 L70 63"/>
      </g>
      <g class="eyes eyes-sad">
        <path class="m-line" d="M39 56 Q45 62 51 58"/><path class="m-line" d="M69 58 Q75 62 81 56"/>
        <path class="m-tear" d="M44 64 Q41 70 44 73 Q47 70 44 64 Z"/>
      </g>
      <g class="eyes eyes-fierce">
        <path class="m-line" d="M38 50 L51 55"/><path class="m-line" d="M82 50 L69 55"/>
        <circle class="m-eye" cx="45" cy="60" r="4.5"/><circle class="m-eye" cx="75" cy="60" r="4.5"/>
      </g>
      <path class="mouth mouth-normal m-line" d="M54 72 Q60 77 66 72"/>
      <path class="mouth mouth-open m-mouth" d="M50 70 Q60 70 70 70 Q68 84 60 84 Q52 84 50 70 Z"/>
      <path class="mouth mouth-sad m-line" d="M53 78 Q60 72 67 78"/>
      <ellipse class="mouth mouth-o m-mouth" cx="60" cy="75" rx="4" ry="5"/>
      <path class="mouth mouth-grit m-line" d="M52 74 L68 74"/>
      <g class="mouth-talk"><ellipse class="m-mouth" cx="60" cy="76" rx="7" ry="6"/><ellipse class="m-tongue" cx="60" cy="79" rx="4" ry="2.2"/></g>
    </g>
    <g class="m-fx m-stars">
      <path d="M14 30 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1 z"/>
      <path d="M100 22 l2 5 5 1 -4 3 1 5 -4 -3 -4 3 1 -5 -4 -3 5 -1 z"/>
    </g>
    <g class="m-fx m-slash"><path d="M104 40 Q118 60 104 84" /></g>
  </svg>
</div>`;
  },

  // Change pose on an existing mascot element, then optionally return to idle.
  setPose(root, pose, backToIdleMs = 0) {
    const el = root && root.querySelector(".mascot");
    if (!el) return;
    el.classList.remove(...this.POSES.map(p => "pose-" + p));
    void el.getBoundingClientRect(); // restart CSS animation
    el.classList.add("pose-" + pose);
    clearTimeout(el._t);
    if (backToIdleMs) el._t = setTimeout(() => this.setPose(root, "idle"), backToIdleMs);
  },

  // Mouth flaps open/closed while the mascot is speaking (ms = 0 stops it).
  talk(root, ms) {
    const el = root && (root.classList && root.classList.contains("mascot") ? root : root.querySelector(".mascot"));
    if (!el) return;
    clearTimeout(el._talk);
    el.classList.toggle("talking", ms > 0);
    if (ms > 0) el._talk = setTimeout(() => el.classList.remove("talking"), ms);
  }
};
