/** True only on the live site. Local runs and Vercel preview builds are not production. */
export const isProductionDeployment = () =>
  process.env.VERCEL_ENV?.trim().toLowerCase() === 'production'
