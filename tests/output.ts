import {resolve} from 'node:path';

export const proofRoot = resolve(process.env.UM_PROOF_DIR || '../um-local-results');
