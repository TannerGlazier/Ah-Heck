import { Router } from 'express';
import { z } from 'zod';

import { prisma } from '../db.js';
import { serializeGame } from '../lib/serializers.js';

const router = Router();

const createPlayerSchema = z.object({
  name: z.string().trim().min(1, 'Player name is required').max(40, 'Player name is too long'),
});

const idSchema = z.object({
  id: z.string().min(1),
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

router.get('/', async (_request, response) => {
  const players = await prisma.player.findMany({
    orderBy: {
      name: 'asc',
    },
  });

  response.json({
    players,
  });
});

router.post('/', async (request, response) => {
  const payload = createPlayerSchema.parse(request.body);
  const existingPlayers = await prisma.player.findMany();
  const existingPlayer = existingPlayers.find(
    (player) => player.name.toLowerCase() === payload.name.toLowerCase(),
  );

  if (existingPlayer) {
    return response.status(200).json({
      player: existingPlayer,
      reused: true,
    });
  }

  const player = await prisma.player.create({
    data: payload,
  });

  return response.status(201).json({
    player,
    reused: false,
  });
});

router.delete('/:id', async (request, response) => {
  const { id } = idSchema.parse(request.params);
  const player = await prisma.player.findUnique({
    where: { id },
  });

  if (!player) {
    return response.status(404).json({
      message: 'Player not found.',
    });
  }

  await prisma.player.delete({
    where: { id },
  });

  return response.status(204).send();
});

router.get('/:id/history', async (request, response) => {
  const { id } = idSchema.parse(request.params);
  const player = await prisma.player.findUnique({
    where: {
      id,
    },
  });

  if (!player) {
    return response.status(404).json({
      message: 'Player not found.',
    });
  }

  const playerGames = await prisma.game.findMany({
    where: {
      gamePlayers: {
        some: {
          playerId: id,
        },
      },
    },
    include: gameDetailInclude,
    orderBy: {
      startedAt: 'desc',
    },
  });

  const serializedGames = playerGames.map(serializeGame);
  const playerGameSummaries = serializedGames.map((game) => {
    const playerStanding = game.standings.find((standing) => standing.playerId === id);
    return {
      id: game.id,
      title: game.title,
      status: game.status,
      startedAt: game.startedAt,
      finishedAt: game.finishedAt,
      totalRounds: game.totalRounds,
      completedRoundCount: game.completedRoundCount,
      totalScore: playerStanding?.totalScore ?? 0,
      place:
        game.standings.findIndex((standing) => standing.playerId === id) >= 0
          ? game.standings.findIndex((standing) => standing.playerId === id) + 1
          : null,
      winner: game.winner,
    };
  });

  const roundScores = await prisma.roundScore.findMany({
    where: {
      playerId: id,
    },
  });

  const gamesWon = playerGameSummaries.filter((game) => game.winner?.playerId === id).length;
  const totalPoints = playerGameSummaries.reduce((sum, game) => sum + game.totalScore, 0);
  const correctBids = roundScores.filter((score) => score.bonusAwarded).length;

  response.json({
    player,
    stats: {
      gamesPlayed: playerGameSummaries.length,
      gamesWon,
      totalPoints,
      correctBids,
      averageScore:
        playerGameSummaries.length > 0
          ? Number((totalPoints / playerGameSummaries.length).toFixed(1))
          : 0,
    },
    games: playerGameSummaries,
  });
});

export default router;
