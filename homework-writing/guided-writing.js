export const lesson7Experience = assignment => assignment?.experience==='lesson7-information-writing-v1';
export const lesson9Experience = assignment => assignment?.experience==='lesson9-fashion-writing-v1';
export const lawExperience = a => a?.experience==='lesson15-lawbreakers-writing-v1';
export const youngExperience = a => a?.experience==='lesson13-young-leaders-writing-v1';
export const trafficExperience = assignment => lawExperience(assignment)||youngExperience(assignment)|| assignment?.experience==='lesson11-traffic-writing-v1';
export const guidedWritingExperience = assignment => assignment?.experience==='lesson5-consumerism-body-v1'||lesson7Experience(assignment)||lesson9Experience(assignment)||trafficExperience(assignment);

export const guidedWritingLessonNumber = assignment => lawExperience(assignment) ? 15 : youngExperience(assignment) ? 13 : trafficExperience(assignment) ? 11 : lesson9Experience(assignment) ? 9 : lesson7Experience(assignment) ? 7 : 5;

export {wordCount} from '../shared/writing/word-count-v1.mjs';

export function splitWritingParts(text) {
  const separator=text.indexOf('\n\n');
  return separator<0?[text,'']:[text.slice(0,separator),text.slice(separator+2)];
}

export function splitFashionParts(text) {
  const [intro,rest]=splitWritingParts(text);
  return [intro,...splitWritingParts(rest)];
}

export function splitTrafficParts(text) {
  const [introduction, body1, remaining] = splitFashionParts(text);
  const [body2, conclusion] = splitWritingParts(remaining);
  return [introduction, body1, body2, conclusion];
}

export function joinWritingParts(...parts) {
  const paragraph=value=>value.replace(/\r\n/g,'\n').replace(/\n[\t ]*\n+/g,'\n').trim();
  return parts.map(paragraph).join('\n\n');
}
