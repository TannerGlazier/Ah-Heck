export function buildRoundPlan(startingCards, stepDown, includeForeheadRound) {
  const descending = [startingCards];

  while (descending[descending.length - 1] > stepDown) {
    const current = descending[descending.length - 1];
    const nextCardCount = current - stepDown;

    descending.push(nextCardCount);
  }

  const rounds = descending.map((cardCount) => ({
    cardCount,
    type: 'standard',
  }));

  if (includeForeheadRound) {
    rounds.push({
      cardCount: 1,
      type: 'forehead',
    });
  }

  if (startingCards > 1) {
    rounds.push({
      cardCount: startingCards,
      type: 'standard',
      isFinalRound: true,
    });
  }

  if (startingCards === 1 && rounds.length > 0) {
    rounds[0].isFinalRound = true;
  }

  return rounds.map((round, index) => ({
    ...round,
    index,
    label:
      round.type === 'forehead'
        ? 'Forehead Round'
        : round.isFinalRound
          ? 'Final Round'
          : `Round ${index + 1}`,
  }));
}

export function calculateRoundPoints(bid, tricksWon) {
  const bonusAwarded = bid === tricksWon;
  return {
    bonusAwarded,
    points: tricksWon + (bonusAwarded ? 10 : 0),
  };
}

export function getNextIncompleteRoundIndex(rounds) {
  const orderedRounds = [...rounds].sort((left, right) => left.index - right.index);
  const nextRound = orderedRounds.find((round) => !round.isCompleted);
  return nextRound ? nextRound.index : orderedRounds.length;
}
