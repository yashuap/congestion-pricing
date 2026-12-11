import * as d3 from "d3";
import * as Plot from "@observablehq/plot";
import {messages, corr, share, groupEffects} from "./data.js";

export const accent = "#257de0";
const ink = "#121212";
const muted = "#6e6e6e";
const gray = "#a3a3a3";
const light = "#d4d4d4";
const fmt = d3.format(".1f");
const pct = d3.format(".0%");

const theme = width => ({
  width,
  marginRight: 48,
  marginBottom: 48,
  style: {fontFamily: "'Libre Franklin', sans-serif", fontSize: "13px", color: ink, overflow: "visible"}
});

const toneFor = focus => theory => focus.includes(theory) ? accent : gray;

const el = (tag, className, text) => Object.assign(document.createElement(tag), {className, textContent: text ?? ""});

export function distribution(S, {message}, width) {
  const bands = d3.range(0, 100, 10);
  const dist = rows => {
    const v = rows.map(d => d.support).filter(d => d != null);
    return bands.map(x => v.filter(s => s >= x && (s < x + 10 || (x === 90 && s === 100))).length / v.length);
  };
  const base = dist(S.controlRows);
  const picked = message ? dist(S.rowsFor(message)) : null;
  const bins = bands.map((x1, i) => ({x1, x2: x1 + 10, control: base[i], message: picked?.[i]}));

  const readout = el("div", "readout");
  readout.innerHTML = `Share who support the toll (above 50): <span class="muted">neutral description ${pct(share(S.controlRows))}</span>` +
    (message ? ` → <span class="accent">${message.toLowerCase()} ${pct(share(S.rowsFor(message)))}</span>` : "");

  const chart = Plot.plot({
    ...theme(width),
    title: "How respondents answered, by 10-point band",
    subtitle: message ? "Gray bars: neutral description. Blue outline: the selected message." : "Neutral description only.",
    height: 380,
    x: {labelAnchor: "center", labelOffset: 40, domain: [0, 100], ticks: d3.range(0, 101, 10), label: "Support for the toll →"},
    y: {domain: [0, 0.3], label: "Share of respondents", tickFormat: "%", grid: true},
    marks: [
      Plot.rectY(bins, {x1: "x1", x2: "x2", y: "control", fill: light, insetLeft: 1, insetRight: 1}),
      message ? Plot.rectY(bins, {x1: "x1", x2: "x2", y: "message", fill: "none", stroke: accent, strokeWidth: 2, insetLeft: 1, insetRight: 1}) : null,
      Plot.ruleY([0], {stroke: ink}),
      Plot.tip(bins, Plot.pointerX({
        x: d => (d.x1 + d.x2) / 2,
        y: d => Math.max(d.control, d.message ?? 0),
        title: d => `${d.x1}–${d.x2 === 100 ? 100 : d.x2 - 1}\nNeutral: ${pct(d.control)}` + (message ? `\n${message}: ${pct(d.message)}` : "")
      }))
    ],
    caption: "Responses of exactly 100 are grouped with 90-99."
  });

  return [readout, chart];
}

export function ranking(S, {focus}, width) {
  const tone = toneFor(focus);
  const chart = Plot.plot({
    ...theme(width),
    title: "Average support for the toll, by message",
    subtitle: "Dots show averages; lines show 95% confidence intervals.",
    height: 330,
    marginLeft: 220,
    marginTop: 40,
    x: {labelAnchor: "center", labelOffset: 40, domain: [46, 68], label: "Support (0-100) →", grid: true},
    y: {domain: S.order, label: null, tickSize: 0},
    marks: [
      Plot.ruleX([S.control.mean], {stroke: ink, strokeDasharray: "3,3"}),
      Plot.text([S.control.mean], {x: d => d, frameAnchor: "top", dy: -14, text: d => `Neutral description: ${fmt(d)}`, fill: ink}),
      Plot.ruleY(S.byTheory, {y: "theory", x1: "lo", x2: "hi", stroke: d => tone(d.theory), strokeWidth: 2}),
      Plot.dot(S.byTheory, {y: "theory", x: "mean", r: 6, fill: d => tone(d.theory), stroke: "white", strokeWidth: 2}),
      Plot.text(S.byTheory, {
        y: "theory", x: "hi", dx: 8, textAnchor: "start",
        text: d => `+${fmt(d.mean - S.control.mean)}`,
        fill: d => focus.includes(d.theory) ? accent : muted,
        fontWeight: d => focus.includes(d.theory) ? 700 : 400
      }),
      Plot.dot(S.byTheory, Plot.pointerY({y: "theory", x: "mean", r: 10, fill: "none", stroke: ink, strokeWidth: 1.5}))
    ]
  });

  const card = el("div", "quote");
  const show = name => {
    card.replaceChildren(
      el("div", "name", name === "Control" ? "Neutral description" : name),
      el("p", "description", messages[name].description)
      // el("div", "source", "Description from the study's supplementary materials.")
    );
  };
  const fallback = focus[0] ?? "Control";
  chart.addEventListener("input", () => show(chart.value?.theory ?? fallback));
  show(fallback);

  return [chart, card];
}

export function mechanism(S, {lens, focus}, width) {
  const tone = toneFor(focus);
  const isControl = d => d.theory === "Control";
  return Plot.plot({
    ...theme(width),
    title: `Support vs. perceived ${lens} across all 25 groups`,
    subtitle: `Correlation across groups: r = ${d3.format(".2f")(corr(S.conditions, lens, "support"))}`,
    height: 440,
    marginRight: 30,
    x: {labelAnchor: "center", labelOffset: 40, domain: [40, 70], label: `Perceived ${lens} (0-100) →`, grid: true},
    y: {domain: [45, 70], label: "↑ Support (0-100)", grid: true},
    marks: [
      Plot.linearRegressionY(S.conditions, {x: lens, y: "support", stroke: light, ci: 0}),
      Plot.dot(S.conditions, {x: lens, y: "support", r: 7, fill: d => isControl(d) ? ink : tone(d.theory), stroke: "white", strokeWidth: 2}),
      Plot.text(S.conditions.filter(isControl), {x: lens, y: "support", text: () => "Neutral description", dx: 12, textAnchor: "start"}),
      focus.length ? Plot.text(S.conditions.filter(d => d.theory === focus[0]).slice(0, 1), {x: lens, y: "support", text: () => "Outcome efficacy", dy: -16, fill: accent, fontWeight: 700}) : null,
      Plot.tip(S.conditions, Plot.pointer({
        x: lens, y: "support",
        title: d => `${d.theory}${isControl(d) ? "" : `\n${d.mode}`}\nSupport: ${fmt(d.support)}\nEffectiveness: ${fmt(d.effectiveness)}\nFairness: ${fmt(d.fairness)}`
      }))
    ]
  });
}

export function formats(S, {format}, width) {
  const span = t => d3.extent(S.cells.filter(c => c.theory === t), c => c.mean);
  return Plot.plot({
    ...theme(width),
    title: "Average support by message and format",
    subtitle: `Blue dots: ${format.toLowerCase()}. Gray dots: the other two formats.`,
    height: 380,
    marginLeft: 220,
    x: {labelAnchor: "center", labelOffset: 40, domain: [46, 70], label: "Support (0–100) →", grid: true},
    y: {domain: S.order, label: null, tickSize: 0},
    marks: [
      Plot.ruleX([S.control.mean], {stroke: ink, strokeDasharray: "3,3"}),
      Plot.ruleY(S.order, {y: d => d, x1: t => span(t)[0], x2: t => span(t)[1], stroke: light, strokeWidth: 2}),
      Plot.dot(S.cells.filter(d => d.mode !== format), {y: "theory", x: "mean", r: 5, fill: gray, stroke: "white", strokeWidth: 1.5}),
      Plot.dot(S.cells.filter(d => d.mode === format), {y: "theory", x: "mean", r: 6.5, fill: accent, stroke: "white", strokeWidth: 2}),
      Plot.tip(S.cells, Plot.pointer({y: "theory", x: "mean", title: d => `${d.theory}\n${d.mode}\nSupport: ${fmt(d.mean)} (n = ${d.n})`}))
    ]
  });
}

export function groups(S, {split}, width) {
  const panels = groupEffects(S, split);
  const baselines = new Map(panels.map(p => [p.group, p.baseline]));
  const effects = panels.flatMap(p => p.effects);
  const tone = toneFor([S.best.theory]);
  return Plot.plot({
    ...theme(width),
    title: "Gain in support over the neutral description, by group",
    subtitle: "Points on a 0-100 scale, with 95% confidence intervals. Each group's neutral baseline follows its name.",
    height: 400,
    marginLeft: 220,
    marginTop: 64,
    fx: {label: null, domain: panels.map(p => p.group), tickFormat: g => `${g} · ${fmt(baselines.get(g))}`},
    x: {labelAnchor: "center", labelOffset: 40, domain: [-5, 25], label: "Gain in support →", grid: true, ticks: 4},
    y: {domain: S.order, label: null, tickSize: 0},
    marks: [
      Plot.ruleX([0], {stroke: ink}),
      Plot.ruleY(effects, {fx: "group", y: "theory", x1: "lo", x2: "hi", stroke: d => tone(d.theory), strokeWidth: 2}),
      Plot.dot(effects, {fx: "group", y: "theory", x: "effect", r: 5.5, fill: d => tone(d.theory), stroke: "white", strokeWidth: 1.5}),
      Plot.tip(effects, Plot.pointer({fx: "group", y: "theory", x: "effect", title: d => `${d.theory}\n${d.group}: +${fmt(d.effect)} points\n95% CI ${fmt(d.lo)} to ${fmt(d.hi)}`}))
    ]
  });
}
