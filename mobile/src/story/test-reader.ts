// This flag selects UI and storage only. The server requires a separate credential.
export const testReader = !process.env.EXPO_PUBLIC_STORY_STORE_URL && (
  __DEV__ || process.env.EXPO_PUBLIC_STORY_TEST === '1' ||
  process.env.EXPO_PUBLIC_PROJECT_T_PHONE_BUILD === 'personal-reader'
);
export const testIds = ['RYTA', 'theLAB', 'LastSignal'];
export const progressKey = (id: string) => (testReader ? 'project-t.test.v1.' : 'project-t.v1.') + id;
