// Deep-merges two plain objects into a new object.
// NB: values which are not plain objects (arrays, null, primitives, ...) are
//     simply overwritten by the later one, not merged.
const isPlainObject = (v) => (v?.constructor === Object);

export const deepMerge = (base, override) => {
  const result = { ... base };
  Object.entries(override).forEach(([k, v]) => {
    const prev = result[k];
    result[k] = (isPlainObject(v) && isPlainObject(prev)) ? deepMerge(prev, v) : v;
  });
  return result;
};
