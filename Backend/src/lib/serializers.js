function bySeat(left, right) {
  return left.seat - right.seat;
}

function byRoundIndex(left, right) {
  return left.index - right.index;
}

export function serializeGame(game) {
  const orderedPlayers = [...game.gamePlayers].sort(bySeat);
  const orderedRounds = [...game.rounds]
    .sort(byRoundIndex)
    .map((round) => ({
      ...round,
      scores: [...round.roundScores]
        .sort((left, right) => left.gamePlayer.seat - right.gamePlayer.seat)
        .map((score) => ({
          id: score.id,
          gamePlayerId: score.gamePlayerId,
          playerId: score.playerId,
          playerName: score.gamePlayer.player.name,
          bid: score.bid,
          tricksWon: score.tricksWon,
          bonusAwarded: score.bonusAwarded,
          points: score.points,
        })),
    }));

  const totalsByGamePlayerId = Object.fromEntries(
    orderedPlayers.map((gamePlayer) => [gamePlayer.id, 0]),
  );

  orderedRounds.forEach((round) => {
    round.scores.forEach((score) => {
      totalsByGamePlayerId[score.gamePlayerId] += score.points;
    });
  });

  const players = orderedPlayers.map((gamePlayer) => ({
    gamePlayerId: gamePlayer.id,
    playerId: gamePlayer.player.id,
    name: gamePlayer.player.name,
    seat: gamePlayer.seat,
    totalScore: totalsByGamePlayerId[gamePlayer.id],
  }));

  const standings = [...players].sort((left, right) => {
    if (right.totalScore !== left.totalScore) {
      return right.totalScore - left.totalScore;
    }

    return left.seat - right.seat;
  });

  return {
    id: game.id,
    title: game.title,
    status: game.status,
    startingCards: game.startingCards,
    stepDown: game.stepDown,
    includeForeheadRound: game.includeForeheadRound,
    currentRoundIndex: game.currentRoundIndex,
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt,
    totalRounds: orderedRounds.length,
    completedRoundCount: orderedRounds.filter((round) => round.isCompleted).length,
    players,
    rounds: orderedRounds,
    standings,
    winner: game.status === 'finished' ? standings[0] ?? null : null,
  };
}

export function serializeGameSummary(game) {
  const detail = serializeGame(game);

  return {
    id: detail.id,
    title: detail.title,
    status: detail.status,
    startedAt: detail.startedAt,
    finishedAt: detail.finishedAt,
    startingCards: detail.startingCards,
    stepDown: detail.stepDown,
    includeForeheadRound: detail.includeForeheadRound,
    currentRoundIndex: detail.currentRoundIndex,
    totalRounds: detail.totalRounds,
    completedRoundCount: detail.completedRoundCount,
    players: detail.players,
    winner: detail.winner,
  };
}
