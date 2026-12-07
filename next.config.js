/** @type {import('next').NextConfig} */
const nextConfig = {
    distDir: '.next',
    eslint: {
        ignoreDuringBuilds: true,
    },
    typescript: {
        ignoreBuildErrors: false,
    },
    images: {
        unoptimized: true,
    },
    experimental: {
        outputFileTracingIncludes: {
            '/api/**/*': ['./node_modules/prisma-client-custom/**/*'],
            '/**/*': ['./node_modules/prisma-client-custom/**/*'],
        },
    },
    transpilePackages: ['sonner'],
    webpack: (config, { isServer, webpack }) => {
        if (!isServer) {
            // CRITICAL: Set globalObject to 'self' to prevent "global is not defined" errors
            config.output.globalObject = 'self';

            // Set target for Electron renderer - COMMENTED OUT to test standard web target stability
            // config.target = 'electron-renderer';

            // Add process polyfill for axios and other libraries
            config.plugins.push(
                new webpack.ProvidePlugin({
                    process: 'process/browser',
                })
            );

            // Disable node modules that shouldn't be bundled for client
            config.resolve.fallback = {
                ...config.resolve.fallback,
                fs: false,
                net: false,
                tls: false,
                crypto: false,
                stream: false,
                path: false,
                os: false,
                process: require.resolve('process/browser'),
            };

            // Externalize Prisma client
            config.externals = config.externals || [];
            config.externals.push({
                '@prisma/client': 'commonjs @prisma/client',
                '.prisma/client': 'commonjs .prisma/client',
                'prisma-client-custom': 'commonjs prisma-client-custom'
            });
        }
        return config;
    },
    async rewrites() {
        return [
            {
                source: '/api/op-visits/:path*',
                destination: '/api/op/visits/:path*',
            },
            {
                source: '/api/op-visits',
                destination: '/api/op/visits',
            },
        ];
    },
    async headers() {
        return [
            {
                source: '/(.*)',
                headers: [
                    {
                        key: 'Content-Security-Policy-Report-Only',
                        value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' http://localhost:* http://127.0.0.1:*; frame-ancestors 'none';",
                    },
                    {
                        key: 'X-Frame-Options',
                        value: 'DENY',
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff',
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
                    },
                ],
            },
        ];
    },
};

const withBundleAnalyzer = require('@next/bundle-analyzer')({
    enabled: process.env.ANALYZE === 'true',
});

module.exports = withBundleAnalyzer(nextConfig);
