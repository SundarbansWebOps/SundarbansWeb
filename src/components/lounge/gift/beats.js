// The one clock of the welcome gift, in ms from the tap. WelcomeGift.vue moves to it and
// chime.js plays to it, so the two cannot drift apart.
export const BEATS = {
  pop: 1150, // the lid goes
  rise: 1300, // the letter climbs out of the box
  sink: 2250, // the empty box leaves
  heart: [2750, 3450], // the seal beats, twice
  unseal: 4050, // the seal lifts off
  flap: 4200, // the envelope opens
  slide: 4600, // the letter slides out
  grow: 5400, // and comes to the reader
  read: 6050, // the words arrive
  done: 7000,
};
// Knocks from inside the box, closer and closer together.
export const KNOCKS = [60, 330, 540, 700, 820, 910, 985, 1050];
