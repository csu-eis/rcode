const { withMainApplication } = require("expo/config-plugins");

// GitHub Release assets cannot set Expo's required response header. Adapt only the
// manifest request, and never forward Expo's device identifiers or error log to GitHub.
module.exports = function withRCodeUpdates(config) {
  const url = config.updates.url;
  return withMainApplication(config, (mod) => {
    const anchor = "super.onCreate()";
    const source = mod.modResults.contents;
    if (source.includes("// RCode release manifest")) return mod;
    if (!source.includes(anchor)) throw new Error("No Android Application.onCreate found");
    mod.modResults.contents = source.replace(
      anchor,
      `${anchor}
    // RCode release manifest
    com.facebook.react.modules.network.OkHttpClientProvider.setOkHttpClientFactory {
      com.facebook.react.modules.network.OkHttpClientProvider.createClientBuilder()
        .addInterceptor { chain ->
          val request = chain.request()
          val runtime = request.header("Expo-Runtime-Version")
          if (request.header("Expo-Platform") == "android" &&
              request.url.toString().startsWith("https://github.com/csu-eis/rcode/releases/download/")) {
            chain.proceed(okhttp3.Request.Builder().url(request.url).build())
          } else if (request.url.toString() != "${url}" || runtime == null || !runtime.matches(Regex("[a-fA-F0-9]{32,128}"))) {
            chain.proceed(request)
          } else {
            val manifest = request.url.newBuilder()
              .setPathSegment(request.url.pathSize - 1, "android-" + runtime + ".json").build()
            val response = chain.proceed(okhttp3.Request.Builder().url(manifest).build())
            val result = response.newBuilder().header("expo-protocol-version", "1")
            if (response.code == 404) result.code(204)
            result.build()
          }
        }.build()
    }`,
    );
    return mod;
  });
};
