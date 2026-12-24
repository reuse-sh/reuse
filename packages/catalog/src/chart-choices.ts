/** One question a reader has, the chart that answers it, and when another chart does it better. */
export interface ChartChoice {
  question: string;
  name: string;
  /** The function of @reuse-sh/charts that builds it. */
  build: string;
  use: string;
  avoid: string;
  /** The example page that shows it. */
  page: string;
}

export const chartChoices: readonly {
  title: string;
  choices: readonly ChartChoice[];
}[] = [
  {
    title: "How does it change?",
    choices: [
      {
        question: "Where is one value heading?",
        name: "Line",
        build: "lineChart",
        use: "Use it for a value over time with seven points or more.",
        avoid:
          "For separate amounts, such as sales per day of one week, use bars.",
        page: "examples/trends",
      },
      {
        question: "What is it doing right now?",
        name: "Live line",
        build: "liveChart",
        use: "Use it for a value that comes every few seconds or faster while someone watches.",
        avoid: "For values that change by the hour or the day, use a line.",
        page: "examples/live",
      },
      {
        question: "How much was it each day?",
        name: "Bars",
        build: "barChart",
        use: "Use them for amounts by day, week or category, up to about thirty.",
        avoid:
          'For forty points or more use form: "stroke", and for a few exact values form: "pin".',
        page: "examples/number-cards",
      },
      {
        question: "Which day was the busiest?",
        name: "Calendar",
        build: "calendarChart",
        use: "Use it for one value a day over two months or more.",
        avoid: "For exact values or a trend, use bars or a line.",
        page: "examples/calendar",
      },
      {
        question: "How far did it swing?",
        name: "Range",
        build: "rangeChart",
        use: "Use it for the lowest and highest value of each hour or day.",
        avoid: "For one value per interval, use a line.",
        page: "examples/detailed-cards",
      },
      {
        question: "Who leads, and who overtook whom?",
        name: "Places",
        build: "rankChart",
        use: "Use it for three to eight names over a few periods.",
        avoid: "When the size of the gap matters, use lines.",
        page: "examples/trends",
      },
      {
        question: "Did it stay up?",
        name: "Status",
        build: "statusChart",
        use: "Use it for the state of a service or a job, period by period.",
        avoid: "For how fast it was, use a line with a band.",
        page: "examples/calendar",
      },
    ],
  },
  {
    title: "What is it made of?",
    choices: [
      {
        question: "What shares make up the total?",
        name: "Share line",
        build: "shareChart",
        use: "Use it with a list of values below, for two to six parts.",
        avoid: "When the total is the main number, use a ring.",
        page: "examples/breakdown",
      },
      {
        question: "What is the total, and its parts?",
        name: "Ring",
        build: "donutChart",
        use: "Use it for two to five parts around one total.",
        avoid:
          "When two parts are close in size, use the share line with its values.",
        page: "examples/breakdown",
      },
      {
        question: "Where does it go?",
        name: "Flow",
        build: "flowChart",
        use: "Use it when one amount splits into outcomes with names.",
        avoid: "When people pass through steps in order, use a funnel.",
        page: "examples/breakdown",
      },
      {
        question: "How do the parts change with the total?",
        name: "Stacked area",
        build: "areaChart",
        use: "Use it for a running total or a base with two to five parts.",
        avoid:
          "For separate days, stack bars. To compare the parts, use lines.",
        page: "examples/stacks",
      },
    ],
  },
  {
    title: "Is it enough?",
    choices: [
      {
        question: "Will we stay within the limit?",
        name: "Limit",
        build: "areaChart",
        use: "Use it with limit and forecast for spending against a budget.",
        avoid: "When only today's level matters, use quota ticks.",
        page: "examples/forecasts",
      },
      {
        question: "How much of the quota is used?",
        name: "Quota ticks",
        build: "shareChart",
        use: 'Use form: "tick" with whole for storage, credits or seats.',
        avoid: "For several goals of different size, use goals.",
        page: "examples/goals",
      },
      {
        question: "How far along are the goals?",
        name: "Goals",
        build: "goalChart",
        use: "Use it for two to six goals, each with its own target.",
        avoid: "For one goal, put it in the card's sentence.",
        page: "examples/goals",
      },
      {
        question: "How good is the score?",
        name: "Dial",
        build: "gaugeChart",
        use: "Use it for one score out of a known maximum.",
        avoid: "When the limits between good and bad matter, use zones.",
        page: "examples/goals",
      },
      {
        question: "Is this value good or bad?",
        name: "Zones",
        build: "zoneChart",
        use: "Use it when each part of the scale has a name.",
        avoid: "Without agreed limits, show the number alone.",
        page: "examples/goals",
      },
    ],
  },
  {
    title: "How do they compare?",
    choices: [
      {
        question: "Which is larger, and did it grow?",
        name: "Rows",
        build: "compareChart",
        use: "Use it to rank names, each beside its plan or its past.",
        avoid: "For change over many periods, use lines.",
        page: "examples/goals",
      },
      {
        question: "Where do people leave?",
        name: "Funnel",
        build: "funnelChart",
        use: "Use it for three to seven steps that people take in order.",
        avoid: "For outcomes without an order, use flow.",
        page: "examples/funnel",
      },
      {
        question: "Do two values move together?",
        name: "Bubbles",
        build: "scatterChart",
        use: "Use it for ten items or more with two values each.",
        avoid: "For a handful of items, use a table.",
        page: "examples/spread",
      },
      {
        question: "Does the average hide something?",
        name: "Swarm",
        build: "swarmChart",
        use: "Use it for every value in two to five groups, up to a few hundred.",
        avoid: "When the values are close together, one number is enough.",
        page: "examples/spread",
      },
      {
        question: "Where is it strong and weak?",
        name: "Profile",
        build: "radarChart",
        use: "Use it for five to eight measures on one scale, for one or two items.",
        avoid: "When exact values matter, use rows.",
        page: "examples/spread",
      },
      {
        question: "What is the trend of each row?",
        name: "Sparkline",
        build: "sparkline",
        use: "Use it in a table cell or a small card, beside the number.",
        avoid:
          "Alone it has no scale, so do not make it the only source of a value.",
        page: "examples/table",
      },
    ],
  },
];
