export interface Step { title: string; detail: string; seconds: number }
export interface Routine { id: 'cramps' | 'tired' | 'low' | 'sleep'; label: string; emoji: string; steps: Step[] }

export const ROUTINES: Routine[] = [
  { id: 'cramps', label: 'Cramps', emoji: '🔥', steps: [
    { title: 'Warmth', detail: 'Place a warm, not hot, compress on your lower belly with cloth between it and your skin.', seconds: 180 },
    { title: 'Child’s pose', detail: 'Kneel, sit back towards your heels and rest your forehead down. Breathe slowly.', seconds: 60 },
    { title: 'Cat and cow', detail: 'On hands and knees, gently round and then arch your back with your breath.', seconds: 60 },
    { title: 'Knees to chest', detail: 'Lie on your back, hug your knees and rock a little from side to side.', seconds: 60 },
  ] },
  { id: 'tired', label: 'Tired', emoji: '🪫', steps: [
    { title: 'Drink water', detail: 'Have a full glass, slowly.', seconds: 30 },
    { title: 'Shoulder rolls', detail: 'Roll your shoulders back, then stretch your arms overhead.', seconds: 45 },
    { title: 'Fresh air', detail: 'Stand by a window or walk for a few minutes.', seconds: 180 },
  ] },
  { id: 'low', label: 'Low or anxious', emoji: '🌧️', steps: [
    { title: 'Look around', detail: 'Name five things you see, four you feel, three you hear.', seconds: 60 },
    { title: 'Long exhale', detail: 'Breathe in for four and out for six.', seconds: 90 },
    { title: 'Reach out', detail: 'Message someone you trust. A single line is enough.', seconds: 60 },
  ] },
  { id: 'sleep', label: 'Can’t sleep', emoji: '🌙', steps: [
    { title: 'Screens down', detail: 'Dim the light and put the phone face down after starting.', seconds: 30 },
    { title: 'Release', detail: 'Relax your feet, legs, belly, shoulders and jaw, one at a time.', seconds: 180 },
    { title: 'Slow breaths', detail: 'Let every breath out be longer than the breath in.', seconds: 120 },
  ] },
];

export const PAIN_WARNING = 'Stop if anything hurts more. See a doctor for severe or sudden pain, pain that stops normal activity, fever, fainting, or very heavy bleeding (soaking a pad or tampon every hour or two).';
