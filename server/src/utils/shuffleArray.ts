export const shuffleArray = <T>(array: readonly T[]): readonly T[] => {
  // Don't mutate input array
  const shuffledArray = [...array];

  for (let i = shuffledArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = shuffledArray[i] as T;
    shuffledArray[i] = shuffledArray[j] as T;
    shuffledArray[j] = temp;
  }
  return shuffledArray;
};
