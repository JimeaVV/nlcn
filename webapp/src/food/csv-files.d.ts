/** A CSV of assets/data as text; Vite puts it in a file of its own. */
declare module '*.csv?raw' {
  const text: string
  export default text
}
