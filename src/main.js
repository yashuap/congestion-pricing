import * as d3 from "d3";
import scrollama from "scrollama";
import {load, modes, share} from "./data.js";
import * as charts from "./charts.js";

const S = await load();
const fmt = d3.format(".1f");
const pct = d3.format(".0%");
const gain = S.best.mean - S.control.mean;

const fills = {
  controlMean: fmt(S.control.mean),
  gain: fmt(gain),
  gainSigned: `+${fmt(gain)}`,
  gainPct: pct(gain / S.control.mean),
  shareControl: pct(share(S.controlRows)),
  shareBest: pct(share(S.rowsFor(S.best.theory))),
  modeSpread: fmt(d3.max(S.byMode, d => d.mean) - d3.min(S.byMode, d => d.mean))
};
document.querySelectorAll("[data-fill]").forEach(node => (node.textContent = fills[node.dataset.fill]));

function select(options, key, emptyLabel) {
  const node = document.createElement("select");
  if (emptyLabel) node.append(new Option(emptyLabel, ""));
  node.append(...options.map(value => new Option(value, value)));
  return {
    node,
    bind: update => node.addEventListener("change", () => update({[key]: node.value || null})),
    sync: state => (node.value = state[key] ?? (emptyLabel ? "" : options[0]))
  };
}

function buttons(options, key) {
  const node = document.createElement("div");
  node.className = "buttons";
  const items = options.map(([label, value]) => Object.assign(document.createElement("button"), {textContent: label, value}));
  node.append(...items);
  return {
    node,
    bind: update => items.forEach(b => b.addEventListener("click", () => update({[key]: b.value}))),
    sync: state => items.forEach(b => b.setAttribute("aria-pressed", b.value === state[key]))
  };
}

function parseStep({message, focus, lens, format, split}) {
  const patch = {};
  if (message !== undefined) patch.message = message || null;
  if (focus !== undefined) patch.focus = focus ? focus.split("|") : [];
  if (lens) patch.lens = lens;
  if (format) patch.format = format;
  if (split) patch.split = split;
  return patch;
}

const sections = [];

// Used Claude to generate this function, simply because I was new to the scrollama library
// and wanted to see a working example of how to use it. I then modified it to fit my needs.
// I still don't fully understand what scrollama's doing, but I will definitely learn it 
// (meaning not using Claude) in future project, the end-product is much more clean and elegant
// for a narrative-style data exploration page than something like Dash or RShiny (though they're
// pretty good for dashboards, albeit kinda ugly).
function mount(id, draw, state, controls = []) {
  const root = document.getElementById(id);
  const figure = root.querySelector(".figure");
  const steps = root.querySelectorAll(".step");
  const render = () => {
    figure.replaceChildren(...[draw(S, state, figure.clientWidth)].flat());
    controls.forEach(c => c.sync(state));
  };
  const update = patch => {
    Object.assign(state, patch);
    render();
  };
  root.querySelector(".controls").append(...controls.map(c => c.node));
  controls.forEach(c => c.bind(update));

  const scroller = scrollama();
  scroller
    .setup({step: steps, offset: 0.6})
    .onStepEnter(({element}) => {
      steps.forEach(s => s.classList.toggle("is-active", s === element));
      update(parseStep(element.dataset));
    });

  render();
  sections.push({render, scroller});
}

mount("distribution", charts.distribution, {message: null}, [
  select(S.order, "message", "Neutral description only")
]);

mount("ranking", charts.ranking, {focus: []});

mount("mechanism", charts.mechanism, {lens: "effectiveness", focus: []}, [
  buttons([["Perceived effectiveness", "effectiveness"], ["Perceived fairness", "fairness"]], "lens")
]);

mount("formats", charts.formats, {format: modes[0]}, [
  buttons(modes.map(m => [m, m]), "format")
]);

mount("groups", charts.groups, {split: "party"}, [
  buttons([["Party", "party"], ["Where they live", "residence"], ["How they commute", "commute"], ["Car ownership", "car"]], "split")
]);

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => sections.forEach(s => (s.render(), s.scroller.resize())), 150);
});
