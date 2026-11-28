import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  DEMO_PLAYER: {
    public: true,
    static: true,
    schema: (value) => value === 'true',
  },
});
