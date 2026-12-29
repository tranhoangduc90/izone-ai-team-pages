// Numeric links published before the library used full CTA codes.
// Only the service may open a lesson and authorize a session.
const numbered={
  "reading": {
    "7": "67-practice-reading_matching_heading_mcq",
    "9": "67-practice-reading_matching_names_sentence_endings_mcq",
    "11": "67-practice-reading_c19_t4_p2_deep_sea_mining",
    "13": "67-practice-reading_c20_t3_p1_frozen_food",
    "14": "67-practice-reading_c21_t1_full_test",
    "16": "67-practice-reading_c21_t2_full_test",
    "18": "67-practice-reading_c21_t3_full_test",
    "20": "67-practice-reading_c21_t4_full_test",
    "22": "67-practice-reading_c20_t2_full_test",
    "24": "67-practice-reading_c20_t4_full_test",
    "27": "67-practice-reading_c19_t3_full_test",
    "29": "67-practice-reading_c17_t1_full_test"
  },
  "listening": {
    "6": "67-practice-listening_c19_t2_p3_recycling_footwear",
    "8": "67-practice-listening_mcq_flowchart",
    "10": "67-practice-listening_c20_t3_p4_inclusive_design",
    "12": "67-practice-listening_c19_t4_p4_tree_planting",
    "15": "67-practice-listening_c21_t1_full_test",
    "16": "67-practice-listening_c21_t2_full_test",
    "19": "67-practice-listening_c21_t3_full_test",
    "21": "67-practice-listening_c21_t4_full_test",
    "23": "67-practice-listening_c20_t1_full_test",
    "26": "67-practice-listening_c20_t2_full_test",
    "28": "67-practice-listening_c20_t4_full_test"
  }
};
export function sharedLesson(skill,query,fallback){
 const table=numbered[skill];
 const keys=[...query.getAll('lesson'),...query.getAll('assignmentCode')];
 if(!keys.length)return fallback;
 const resolve=value=>Object.hasOwn(table,value)?table[value]:value;
 const code=resolve(keys[0]);
 if(!code||!keys.every(k=>resolve(k)===code))return null;
 // Keep the session keys already in use for the original exercises.
 return (skill==='reading'?['7','9']:['8']).includes(keys[0])?keys[0]:code;
}
