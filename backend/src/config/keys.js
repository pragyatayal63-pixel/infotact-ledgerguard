const getKeys = () => {
  const privateKey = process.env.RSA_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const publicKey = process.env.RSA_PUBLIC_KEY?.replace(/\\n/g, '\n');

  if (!publicKey) {
    throw new Error('RSA_PUBLIC_KEY is not configured');
  }

  return { privateKey, publicKey };
};

module.exports = { getKeys };
