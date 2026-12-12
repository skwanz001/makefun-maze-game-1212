// The three wings of the Orrery Glasshouse. Each wing is bigger, more
// braided and better guarded than the last, so the atlas fills slower and
// a wrong turn costs more the deeper the survey goes.

export const WINGS = [
  {
    name: 'Wing I — The Fern Court',
    short: 'FERN COURT',
    cols: 15, rows: 11, braid: 0.25, wardens: 0, wardenSpeed: 0,
    blurb: 'Ferns, wet stone and one brass key. Learn the surveyor\'s trade.',
  },
  {
    name: 'Wing II — The Orrery Hall',
    short: 'ORRERY HALL',
    cols: 19, rows: 13, braid: 0.4, wardens: 1, wardenSpeed: 3.1,
    blurb: 'A clockwork warden walks these corridors. Do not let it touch you.',
  },
  {
    name: 'Wing III — The Star Vault',
    short: 'STAR VAULT',
    cols: 23, rows: 15, braid: 0.55, wardens: 2, wardenSpeed: 3.55,
    blurb: 'Two wardens, the longest chart, and the gate out of the glasshouse.',
  },
];

export const RULES = {
  playerSpeed: 6.4,        // cells per second, walking
  sprintSpeed: 9.6,        // cells per second with Shift held
  staminaMax: 100,
  staminaDrain: 34,        // per second of sprinting
  staminaRegen: 22,        // per second of walking
  catchPenaltySeconds: 10, // added to the clock when a warden catches you
  hintCostSeconds: 5,      // added to the clock per golden-thread hint
  hintsPerWing: 3,
  chalkMarks: 14,
  chartScore: 150,
  wingScore: 500,
  sightRadius: 2,          // cells charted around the surveyor
};
