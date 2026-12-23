import { z } from 'zod';
import { numberSchema } from './primitive-schemas';

export const oasisOccupationRowSchema = z.strictObject({
  occupiedOases: numberSchema,
  herosMansionLevel: numberSchema,
});

export type OasisOccupation = z.infer<typeof oasisOccupationRowSchema>;
