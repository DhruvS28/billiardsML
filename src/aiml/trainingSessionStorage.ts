import type { NetworkArchitecture } from '../interfaces';
import { NeuralNetwork } from './neuralNetwork';
import { Evolution } from './evolution';

const SESSION_STORAGE_KEY = 'billiardsML.trainingSession';
const SESSION_VERSION = 1;

export interface StoredElite {
  fitness: number;
  weightsMatrix: NeuralNetwork['weightsMatrix'];
  biasesMatrix: NeuralNetwork['biasesMatrix'];
}

export interface StoredTrainingSession {
  generation: number;
  bestElite: StoredElite;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isNumberVector(value: unknown, length: number): value is number[] {
  return Array.isArray(value) &&
    value.length === length &&
    value.every(item => typeof item === 'number' && Number.isFinite(item));
}

function isMatrix(value: unknown, rows: number, columns: number): value is number[][] {
  return Array.isArray(value) &&
    value.length === rows &&
    value.every(row => isNumberVector(row, columns));
}

function isStoredElite(value: unknown, architecture: NetworkArchitecture): value is StoredElite {
  if (!isRecord(value) || typeof value.fitness !== 'number' || !Number.isFinite(value.fitness)) {
    return false;
  }

  const weights = value.weightsMatrix;
  const biases = value.biasesMatrix;
  return isRecord(weights) &&
    isRecord(biases) &&
    isMatrix(weights.weights1, architecture.layer1, architecture.input) &&
    isMatrix(weights.weights2, architecture.layer2, architecture.layer1) &&
    isMatrix(weights.weights3, architecture.output, architecture.layer2) &&
    isNumberVector(biases.bias1, architecture.layer1) &&
    isNumberVector(biases.bias2, architecture.layer2) &&
    isNumberVector(biases.bias3, architecture.output);
}

export function saveTrainingSession(evolution: Evolution): void {
  const bestElite = evolution.bestIndividual ??
    [...evolution.population].sort((a, b) => b.fitness - a.fitness)[0];

  if (!bestElite) {
    throw new Error('There is no elite network to save.');
  }

  const session = {
    version: SESSION_VERSION,
    generation: evolution.generation,
    bestElite: {
      fitness: bestElite.fitness,
      weightsMatrix: bestElite.network.weightsMatrix,
      biasesMatrix: bestElite.network.biasesMatrix
    }
  };

  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export function loadTrainingSession(
  architecture: NetworkArchitecture
): StoredTrainingSession | null {
  const serializedSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (serializedSession === null) {
    return null;
  }

  let session: unknown;
  try {
    session = JSON.parse(serializedSession);
  } catch {
    throw new Error('The saved training session is not valid JSON.');
  }

  if (
    !isRecord(session) ||
    session.version !== SESSION_VERSION ||
    typeof session.generation !== 'number' ||
    !Number.isInteger(session.generation) ||
    session.generation < 0 ||
    !isStoredElite(session.bestElite, architecture)
  ) {
    throw new Error('The saved training session is invalid or incompatible.');
  }

  return {
    generation: session.generation,
    bestElite: session.bestElite
  };
}

export function restoreTrainingSession(
  evolution: Evolution,
  session: StoredTrainingSession,
  architecture: NetworkArchitecture
): void {
  evolution.generation = session.generation;

  const network = new NeuralNetwork(architecture);
  network.weightsMatrix = {
    weights1: session.bestElite.weightsMatrix.weights1.map(row => [...row]),
    weights2: session.bestElite.weightsMatrix.weights2.map(row => [...row]),
    weights3: session.bestElite.weightsMatrix.weights3.map(row => [...row])
  };
  network.biasesMatrix = {
    bias1: [...session.bestElite.biasesMatrix.bias1],
    bias2: [...session.bestElite.biasesMatrix.bias2],
    bias3: [...session.bestElite.biasesMatrix.bias3]
  };

  evolution.bestIndividual = { network: network.clone(), fitness: session.bestElite.fitness };
  evolution.bestFitness = session.bestElite.fitness;

  const eliteCount = Math.min(evolution.eliteCount, evolution.population.length);
  const seed = { network, fitness: 0 };
  evolution.population[0] = seed;
  for (let index = 1; index < eliteCount; index++) {
    evolution.createCandidate(seed);
  }
}
