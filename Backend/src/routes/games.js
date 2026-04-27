import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../db.js';
import { calculateRoundPoints, buildRoundPlan, getNextIncompleteRoundIndex } from '../lib/gameRules.js';
import { serializeGame, serializeGameSummary } from '../lib/serializers.js';

const router = Router();

const playerSelectionSchema = z
  .object({
    playerId: z.string().min(1).optional(),
    name: z.string().trim().min(1).max(40).optional(),
    seat: z.coerce.number().int().min(0),
  })
  .refine((value) => value.playerId || value.name, {
    message: 'Each selected player needs either a saved player id or a name.',
  });

const createGameSchema = z.object({
  title: z.string().trim().max(80).optional().default(''),
  startingCards: z.coerce.number().int().min(1).max(52),
  stepDown: z.coerce.number().int().min(1).max(12),
  includeForeheadRound: z.coerce.boolean().default(false),
  players: z
    .array(playerSelectionSchema)
    .min(2, 'At least two players are required.')
    .refine(
      (players) => new Set(players.map((player) => player.seat)).size === players.length,
      'Each player seat must be unique.',
    ),
});

const roundScoreSchema = z.object({
  gamePlayerId: z.string().min(1),
  bid: z.coerce.number().int().min(0),
  tricksWon: z.coerce.number().int().min(0),
});

const saveRoundSchema = z.object({
  scores: z.array(roundScoreSchema).min(1),
});

const routeParamsSchema = z.object({
  id: z.string().min(1),
  roundIndex: z.coerce.number().int().min(0),
});

const gameDetailInclude = {
  gamePlayers: {
    include: {
      player: true,
    },
    orderBy: {
      seat: 'asc',
    },
  },
  rounds: {
    include: {
      roundScores: {
        include: {
          gamePlayer: {
            include: {
              player: true,
            },
          },
        },
      },
    },
    orderBy: {
      index: 'asc',
    },
  },
};

function createDefaultGameTitle() {
  return `Game on ${new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
}

async function hydrateGame(gameId) {
  return prisma.game.findUnique({
    where: {
      id: gameId,
    },
    include: gameDetailInclude,
  });
}

async function resolvePlayers(selectedPlayers) {
  const existingPlayers = await prisma.player.findMany();
  const resolvedPlayers = [];

  for (const playerSelection of selectedPlayers.sort((left, right) => left.seat - right.seat)) {
    if (playerSelection.playerId) {
      const player = await prisma.player.findUnique({
        where: {
          id: playerSelection.playerId,
        },
      });

      if (!player) {
        throw new Error(`Player ${playerSelection.playerId} was not found.`);
      }

      resolvedPlayers.push({
        playerId: player.id,
        seat: playerSelection.seat,
      });
      continue;
    }

    const existingPlayer = existingPlayers.find(
      (player) => player.name.toLowerCase() === playerSelection.name.toLowerCase(),
    );

    if (existingPlayer) {
      resolvedPlayers.push({
        playerId: existingPlayer.id,
        seat: playerSelection.seat,
      });
      continue;
    }

    const createdPlayer = await prisma.player.create({
      data: {
        name: playerSelection.name,
      },
    });

    existingPlayers.push(createdPlayer);

    resolvedPlayers.push({
      playerId: createdPlayer.id,
      seat: playerSelection.seat,
    });
  }

  return resolvedPlayers;
}

router.get('/', async (_request, response) => {
  const games = await prisma.game.findMany({
    include: gameDetailInclude,
    orderBy: {
      startedAt: 'desc',
    },
  });

  response.json({
    games: games.map(serializeGameSummary),
  });
});

router.get('/active', async (_request, response) => {
  const activeGame = await prisma.game.findFirst({
    where: {
      status: 'active',
    },
    include: gameDetailInclude,
    orderBy: {
      startedAt: 'desc',
    },
  });

  response.json({
    game: activeGame ? serializeGame(activeGame) : null,
  });
});

router.get('/export', async (_request, response) => {
  const [players, games, gamePlayers, rounds, roundScores] = await Promise.all([
    prisma.player.findMany(),
    prisma.game.findMany(),
    prisma.gamePlayer.findMany(),
    prisma.round.findMany(),
    prisma.roundScore.findMany(),
  ]);

  const exportedAt = new Date().toISOString();

  response.setHeader('Content-Type', 'application/json');
  response.setHeader(
    'Content-Disposition',
    `attachment; filename="ah-heck-export-${exportedAt.slice(0, 10)}.json"`,
  );
  response.send(
    JSON.stringify(
      {
        exportedAt,
        players,
        games,
        gamePlayers,
        rounds,
        roundScores,
      },
      null,
      2,
    ),
  );
});

router.post('/', async (request, response) => {
  const payload = createGameSchema.parse(request.body);
  const resolvedPlayers = await resolvePlayers(payload.players);
  const uniquePlayers = new Set(resolvedPlayers.map((player) => player.playerId));

  if (uniquePlayers.size !== resolvedPlayers.length) {
    return response.status(400).json({
      message: 'A player can only be added to the same game once.',
    });
  }

  const rounds = buildRoundPlan(
    payload.startingCards,
    payload.stepDown,
    payload.includeForeheadRound,
  );

  const createdGame = await prisma.game.create({
    data: {
      title: payload.title || createDefaultGameTitle(),
      startingCards: payload.startingCards,
      stepDown: payload.stepDown,
      includeForeheadRound: payload.includeForeheadRound,
      currentRoundIndex: 0,
      gamePlayers: {
        create: resolvedPlayers.map((player) => ({
          playerId: player.playerId,
          seat: player.seat,
        })),
      },
      rounds: {
        create: rounds.map((round) => ({
          index: round.index,
          cardCount: round.cardCount,
          label: round.label,
          type: round.type,
        })),
      },
    },
  });

  const hydratedGame = await hydrateGame(createdGame.id);
  response.status(201).json({
    game: serializeGame(hydratedGame),
  });
});

router.get('/:id', async (request, response) => {
  const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
  const game = await hydrateGame(id);

  if (!game) {
    return response.status(404).json({
      message: 'Game not found.',
    });
  }

  response.json({
    game: serializeGame(game),
  });
});

router.delete('/:id', async (request, response) => {
  const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
  const game = await prisma.game.findUnique({
    where: {
      id,
    },
  });

  if (!game) {
    return response.status(404).json({
      message: 'Game not found.',
    });
  }

  await prisma.game.delete({
    where: {
      id,
    },
  });

  return response.status(204).send();
});

router.put('/:id/rounds/:roundIndex', async (request, response) => {
  const { id, roundIndex } = routeParamsSchema.parse(request.params);
  const payload = saveRoundSchema.parse(request.body);
  const game = await hydrateGame(id);

  if (!game) {
    return response.status(404).json({
      message: 'Game not found.',
    });
  }

  const targetRound = game.rounds.find((round) => round.index === roundIndex);

  if (!targetRound) {
    return response.status(404).json({
      message: 'Round not found.',
    });
  }

  const gamePlayerIds = new Set(game.gamePlayers.map((player) => player.id));
  const uniqueScoreIds = new Set(payload.scores.map((score) => score.gamePlayerId));

  if (uniqueScoreIds.size !== game.gamePlayers.length || payload.scores.length !== game.gamePlayers.length) {
    return response.status(400).json({
      message: 'Every player must have exactly one score entry for the round.',
    });
  }

  for (const score of payload.scores) {
    if (!gamePlayerIds.has(score.gamePlayerId)) {
      return response.status(400).json({
        message: 'One or more score entries do not belong to this game.',
      });
    }

    if (score.bid > targetRound.cardCount || score.tricksWon > targetRound.cardCount) {
      return response.status(400).json({
        message: `Bids and tricks must be between 0 and ${targetRound.cardCount} for this round.`,
      });
    }
  }

  const totalTricksWon = payload.scores.reduce((sum, score) => sum + score.tricksWon, 0);

  if (totalTricksWon !== targetRound.cardCount) {
    return response.status(400).json({
      message: `Tricks won must add up to ${targetRound.cardCount} for this round.`,
    });
  }

  await prisma.$transaction(async (transaction) => {
    for (const score of payload.scores) {
      const gamePlayer = game.gamePlayers.find((player) => player.id === score.gamePlayerId);
      const { points, bonusAwarded } = calculateRoundPoints(score.bid, score.tricksWon);

      await transaction.roundScore.upsert({
        where: {
          roundId_gamePlayerId: {
            roundId: targetRound.id,
            gamePlayerId: score.gamePlayerId,
          },
        },
        update: {
          bid: score.bid,
          tricksWon: score.tricksWon,
          points,
          bonusAwarded,
        },
        create: {
          roundId: targetRound.id,
          gamePlayerId: score.gamePlayerId,
          playerId: gamePlayer.playerId,
          bid: score.bid,
          tricksWon: score.tricksWon,
          points,
          bonusAwarded,
        },
      });
    }

    await transaction.round.update({
      where: {
        id: targetRound.id,
      },
      data: {
        isCompleted: true,
        completedAt: new Date(),
      },
    });

    const refreshedRounds = await transaction.round.findMany({
      where: {
        gameId: id,
      },
      orderBy: {
        index: 'asc',
      },
    });

    const nextIncompleteRoundIndex = getNextIncompleteRoundIndex(refreshedRounds);
    const isFinished = nextIncompleteRoundIndex >= refreshedRounds.length;

    await transaction.game.update({
      where: {
        id,
      },
      data: {
        status: isFinished ? 'finished' : 'active',
        currentRoundIndex: isFinished
          ? Math.max(refreshedRounds.length - 1, 0)
          : nextIncompleteRoundIndex,
        finishedAt: isFinished ? new Date() : null,
      },
    });
  });

  const updatedGame = await hydrateGame(id);
  response.json({
    game: serializeGame(updatedGame),
  });
});

router.post('/:id/undo-last-round', async (request, response) => {
  const { id } = z.object({ id: z.string().min(1) }).parse(request.params);
  const game = await hydrateGame(id);

  if (!game) {
    return response.status(404).json({
      message: 'Game not found.',
    });
  }

  const lastCompletedRound = [...game.rounds]
    .filter((round) => round.isCompleted)
    .sort((left, right) => right.index - left.index)[0];

  if (!lastCompletedRound) {
    return response.status(400).json({
      message: 'There are no completed rounds to undo yet.',
    });
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.roundScore.deleteMany({
      where: {
        roundId: lastCompletedRound.id,
      },
    });

    await transaction.round.update({
      where: {
        id: lastCompletedRound.id,
      },
      data: {
        isCompleted: false,
        completedAt: null,
      },
    });

    await transaction.game.update({
      where: {
        id,
      },
      data: {
        status: 'active',
        currentRoundIndex: lastCompletedRound.index,
        finishedAt: null,
      },
    });
  });

  const updatedGame = await hydrateGame(id);
  response.json({
    game: serializeGame(updatedGame),
  });
});

export default router;
