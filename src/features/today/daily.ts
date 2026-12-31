export function greeting(hour: number): string {
  return hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night';
}

const RITUALS = [
  'Take a five minute break away from screens.', 'Drink a glass of water, slowly.', 'Write one line about how today feels.',
  'Try one round of slow breathing.', 'Take a gentle walk, even a short one.', 'Stretch your shoulders and neck.', 'Name one thing that went well.',
];
const PROMPTS = [
  'What felt good today?', 'What is taking your energy?', 'What do you need a little more of?', 'What are you proud of this week?',
  'What would make tomorrow easier?', 'Who made you smile recently?', 'How does your body feel right now?',
];
const dayNumber = (date: string) => Math.floor(Date.parse(date + 'T00:00:00Z') / 86_400_000);
export const ritualFor = (date: string) => RITUALS[dayNumber(date) % RITUALS.length];
export const promptFor = (date: string) => PROMPTS[dayNumber(date) % PROMPTS.length];
