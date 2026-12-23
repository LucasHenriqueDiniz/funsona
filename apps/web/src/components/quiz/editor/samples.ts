// Pictures for the examples of each type. They are the middle of result pictures of the site's own catalogue.
const sample = (name: string) => `/samples/${name}.webp`;

export const SAMPLES = {
  lisboa: sample("lisboa"),
  praia: sample("praia"),
  serra: sample("serra"),
  cidade: sample("cidade"),
  cachoeira: sample("cachoeira"),
  tradicional: sample("tradicional"),
  churrasco: sample("churrasco"),
  sal: sample("sal"),
  queijo: sample("queijo"),
  jalapeno: sample("jalapeno"),
};
