import * as d3 from "d3";

export const modes = ["Narrative", "Misperception correction", "Cognitive elaboration"];

export const groupOrder = {
  party: ["Democrat", "Republican", "Independent"],
  residence: ["New York City", "Outside the city"],
  commute: ["Drives to work", "Does not drive"],
  car: ["Owns a car", "No car"]
};

export const messages = {
  "Control": {description: "The Control condition provided participants with neutral, factual information about the congestion pricing policy in New York City. It described when and how the program was implemented, who pays the tolls, and what the official goals are—reducing traffic congestion and funding public transit improvements. Unlike the theory-based interventions, the control message was designed to be informational only, without embedding psychological framings or persuasive appeals."},
  "Governmental outcome efficacy": {description: "The Outcome Efficacy intervention emphasized the tangible benefits that congestion pricing has already produced in New York City. Participants learned that the policy led to millions fewer cars entering Manhattan, faster travel speeds, fewer crashes, and improved transit and safety outcomes. By providing concrete, outcome-focused evidence of policy effectiveness, the intervention framed congestion pricing as a proven success and sought to increase support through enhanced perceptions of efficacy and fairness."},
  "Reducing psychological distance": {description: "The Reducing Psychological Distance intervention emphasized the negative consequences of repealing congestion pricing and returning to pre-policy conditions. Participants were asked to imagine the return of gridlock, pollution, traffic injuries, and noise, particularly for vulnerable neighborhoods like the Bronx. By making these consequences feel more proximate and personally relevant, the intervention reduced psychological distance and increased salience and made the costs of inaction or reversal more salient, therefore boosting support for the policy."},
  "Future thinking": {description: "The Letter to Future Generations intervention emphasized the long-term legacy of policy choices made today. Participants were asked to imagine a child growing up in New York in 2055 and to consider how congestion pricing would shape the quality of their life. By prompting participants to reflect on intergenerational responsibility and to write a personal “letter to the future,” the intervention framed policy support as part of leaving behind a meaningful legacy and leveraged future orientation and moral responsibility toward future generations."},
  "Binding morals": {description: "The Binding Morals intervention emphasized that New York City is a sacred space under threat from pollution, noise, and congestion. Across narrative, cognitive elaboration, and misperception-correction formats, participants were invited to view the city’s parks, bridges, and neighborhoods as morally significant spaces being “desecrated” by traffic and smog. By framing congestion pricing as an act of moral restoration, the intervention sought to activate the moral foundations of purity, sanctity, and community obligation, encouraging participants to see policy support as a way of protecting what is sacred."},
  "Social norms": {description: "The Norm Appeal intervention emphasized that support for congestion pricing is growing rapidly among New Yorkers. Participants were presented with statistics and stories showing that transit riders, Manhattan residents, and even drivers increasingly endorse the policy and experience its benefits. By highlighting rising public approval and aligning New York with global precedents such as London and Stockholm, the intervention framed congestion pricing as the emerging social consensus, leveraging descriptive norms to encourage participants to align with the majority trend."},
  "Collective efficacy": {description: "The Collective Efficacy intervention emphasized that successful policy change requires coordinated effort between government institutions and the public. Participants were reminded of New York’s history of collective achievements, such as smoking bans and Open Streets, and asked to see congestion pricing as another example of shared progress. By framing success as dependent on both government follow-through and individual participation, the intervention leveraged beliefs in collective efficacy—the sense that coordinated actions can meaningfully shape outcomes."},
  "Hope and anger": {description: "The Hope and Anger intervention emphasized the emotional arc of frustration with years of gridlock and political delay, followed by hope at the implementation of congestion pricing. Participants were invited to recall personal experiences of anger at traffic and to reframe that frustration as fuel for constructive change, while also cultivating hope about the improvements already underway. By explicitly combining anger (as a motivator to demand change) and hope (as a motivator to believe in progress), the intervention leveraged approach-oriented emotions to sustain momentum for policy support."},
  "Warm glow": {description: "The Warm Glow intervention emphasized the uplifting emotional rewards of acting on shared values to improve one’s community. Participants were prompted to reflect on experiences of pride, joy, or connection when taking action and to see congestion pricing as an opportunity to experience similar emotions. By framing climate-related behavior as not only beneficial for the city but also intrinsically rewarding, the intervention leveraged positive affect, social connection, and the “warm glow” of prosocial action to increase support."}
};

export function stats(values) {
  const v = values.filter(d => d != null);
  const n = v.length, mean = d3.mean(v), se = d3.deviation(v) / Math.sqrt(n);
  return {n, mean, se, lo: mean - 1.96 * se, hi: mean + 1.96 * se};
}

export function corr(rows, a, b) {
  const ma = d3.mean(rows, d => d[a]), mb = d3.mean(rows, d => d[b]);
  return d3.sum(rows, d => (d[a] - ma) * (d[b] - mb)) /
    Math.sqrt(d3.sum(rows, d => (d[a] - ma) ** 2) * d3.sum(rows, d => (d[b] - mb) ** 2));
}

export const share = rows => d3.mean(rows.filter(d => d.support != null), d => d.support > 50);

export async function load() {
  const data = await d3.csv(`${import.meta.env.BASE_URL}study1.csv`, d3.autoType);
  const rowsFor = theory => data.filter(d => d.theory === theory);
  const controlRows = rowsFor("Control");
  const control = stats(controlRows.map(d => d.support));

  const byTheory = d3.groups(data.filter(d => d.theory !== "Control"), d => d.theory)
    .map(([theory, rows]) => ({theory, ...stats(rows.map(d => d.support))}))
    .sort((a, b) => b.mean - a.mean);
  const order = byTheory.map(d => d.theory);
  const best = byTheory[0];

  const conditions = d3.groups(data, d => d.theory, d => d.mode).flatMap(([theory, ms]) =>
    ms.map(([mode, rows]) => ({
      theory, mode,
      support: d3.mean(rows, d => d.support),
      fairness: d3.mean(rows, d => d.fairness),
      effectiveness: d3.mean(rows, d => d.effectiveness)
    }))
  );

  const cells = d3.groups(data.filter(d => d.theory !== "Control"), d => d.theory, d => d.mode)
    .flatMap(([theory, ms]) => ms.map(([mode, rows]) => ({theory, mode, ...stats(rows.map(d => d.support))})));

  const byMode = modes.map(mode => ({mode, ...stats(data.filter(d => d.mode === mode).map(d => d.support))}));

  return {data, rowsFor, controlRows, control, byTheory, order, best, conditions, cells, byMode};
}

export function groupEffects(S, split) {
  return groupOrder[split].map(group => {
    const inGroup = S.data.filter(d => d[split] === group);
    const base = stats(inGroup.filter(d => d.theory === "Control").map(d => d.support));
    const effects = S.order.map(theory => {
      const s = stats(inGroup.filter(d => d.theory === theory).map(d => d.support));
      const effect = s.mean - base.mean, se = Math.hypot(s.se, base.se);
      return {group, theory, effect, lo: effect - 1.96 * se, hi: effect + 1.96 * se};
    });
    return {group, baseline: base.mean, effects};
  });
}
