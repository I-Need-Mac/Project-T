module.exports = ({ config }) => {
  const tablet = process.env.EXPO_PUBLIC_READER_EDITION === 'tablet';
  return {
    ...config,
    ios: { ...config.ios, supportsTablet: tablet, isTabletOnly: tablet },
  };
};
