/** The step-by-step player, used on every replay page. site/src/replay.js runs it. */
export const STAGE = `<div class="card" id="stage">
    <canvas id="lines" aria-hidden="true"></canvas>
    <div class="pad">
      <h2 id="title"></h2><p class="s" id="subtitle"></p>
      <div class="view"><div><div id="date"></div><div id="clock"></div><div class="nums" id="nums"></div></div><div id="picture"></div></div>
      <div class="play">
        <button id="toggle">Play</button><button id="back">Back</button><button id="next">Next</button>
        <div class="track"><div class="rail"></div><div class="fill" id="fill"></div><div id="ticks"></div><input id="seek" type="range" min="0" max="1000" value="0" aria-label="Position in the replay"></div>
        <button id="speed" aria-label="Playback speed">1x</button>
      </div>
      <div class="now"><div class="tell"><div id="what"></div><div id="move"></div></div><div id="evidence"></div></div>
      <p class="s note" id="note"></p>
      <details><summary>Every step in this replay</summary><ol id="steps"></ol></details>
    </div>
  </div>`;
