package com.mtapk.template;

import android.app.Activity;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.LinearLayout;

import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.OnUserEarnedRewardListener;
import com.google.android.gms.ads.initialization.InitializationStatus;
import com.google.android.gms.ads.initialization.OnInitializationCompleteListener;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardItem;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.startapp.sdk.ads.banner.Banner;
import com.startapp.sdk.adsbase.Ad;
import com.startapp.sdk.adsbase.StartAppAd;
import com.startapp.sdk.adsbase.StartAppSDK;
import com.startapp.sdk.adsbase.adlisteners.AdEventListener;
import com.startapp.sdk.adsbase.adlisteners.VideoListener;

import org.json.JSONObject;

/**
 * Banner, interstitial and rewarded ads from AdMob or Start.io, chosen when the app was made.
 * HTML apps can also call MTAds.showInterstitial() and MTAds.showRewarded() from their own script;
 * a reward is reported by the "mtreward" event on window (and by window.onMTReward if defined).
 */
final class Ads {
    private static Activity activity;
    private static WebView web;
    private static boolean admob, startio;
    private static String interstitialId = "", rewardedId = "";
    private static AdView adView;
    private static Banner startBanner;
    private static InterstitialAd admobInterstitial;
    private static RewardedAd admobRewarded;
    private static StartAppAd startRewarded;
    private static boolean startRewardedReady;
    private static final Handler handler = new Handler(Looper.getMainLooper());
    private static Runnable ticker;

    static void init(Activity a, LinearLayout root, WebView w, JSONObject config, boolean htmlApp) {
        if (config == null) return;
        activity = a;
        web = w;
        admob = "admob".equals(config.optString("provider"));
        startio = "startio".equals(config.optString("provider"));
        if (!admob && !startio) return;
        interstitialId = config.optString("interstitial");
        rewardedId = htmlApp ? config.optString("rewarded") : "";
        final String banner = config.optString("banner");
        final boolean top = config.optBoolean("bannerTop");
        final int minutes = config.optInt("interval", 3);
        try {
            if (admob) {
                MobileAds.initialize(a, new OnInitializationCompleteListener() {
                    @Override
                    public void onInitializationComplete(InitializationStatus status) {
                    }
                });
                if (!banner.isEmpty()) {
                    adView = new AdView(a);
                    adView.setAdSize(AdSize.BANNER);
                    adView.setAdUnitId(banner);
                    place(root, adView, top);
                    adView.loadAd(new AdRequest.Builder().build());
                }
            } else {
                StartAppSDK.init(a, config.optString("appId"), false);
                if (!banner.isEmpty()) {
                    startBanner = new Banner(a);
                    place(root, startBanner, top);
                }
            }
        } catch (Throwable t) {
            return; // ads must never stop the app itself
        }
        if (htmlApp && (!interstitialId.isEmpty() || !rewardedId.isEmpty())) web.addJavascriptInterface(new Bridge(), "MTAds");
        preload();
        if (!interstitialId.isEmpty()) {
            final long every = minutes * 60000L;
            handler.postDelayed(new Runnable() {
                @Override
                public void run() {
                    showInterstitial();
                }
            }, 4000);
            if (every > 0) {
                ticker = new Runnable() {
                    @Override
                    public void run() {
                        showInterstitial();
                        handler.postDelayed(this, every);
                    }
                };
                handler.postDelayed(ticker, every);
            }
        }
    }

    private static void place(LinearLayout root, View v, boolean top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        p.gravity = Gravity.CENTER_HORIZONTAL;
        root.addView(v, top ? 0 : root.getChildCount(), p);
    }

    private static void preload() {
        try {
            if (admob) {
                if (!interstitialId.isEmpty()) {
                    InterstitialAd.load(activity, interstitialId, new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
                        @Override
                        public void onAdLoaded(InterstitialAd ad) {
                            admobInterstitial = ad;
                        }

                        @Override
                        public void onAdFailedToLoad(LoadAdError error) {
                            admobInterstitial = null;
                        }
                    });
                }
                if (!rewardedId.isEmpty()) {
                    RewardedAd.load(activity, rewardedId, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
                        @Override
                        public void onAdLoaded(RewardedAd ad) {
                            admobRewarded = ad;
                        }

                        @Override
                        public void onAdFailedToLoad(LoadAdError error) {
                            admobRewarded = null;
                        }
                    });
                }
            } else if (startio && !rewardedId.isEmpty()) {
                startRewardedReady = false;
                startRewarded = new StartAppAd(activity);
                startRewarded.setVideoListener(new VideoListener() {
                    @Override
                    public void onVideoCompleted() {
                        rewarded();
                    }
                });
                startRewarded.loadAd(StartAppAd.AdMode.REWARDED_VIDEO, new AdEventListener() {
                    @Override
                    public void onReceiveAd(Ad ad) {
                        startRewardedReady = true;
                    }

                    @Override
                    public void onFailedToReceiveAd(Ad ad) {
                        startRewardedReady = false;
                    }
                });
            }
        } catch (Throwable ignored) {
        }
    }

    static void showInterstitial() {
        try {
            if (admob && admobInterstitial != null) {
                InterstitialAd ad = admobInterstitial;
                admobInterstitial = null;
                ad.show(activity);
                preload();
            } else if (startio) {
                StartAppAd.showAd(activity);
            }
        } catch (Throwable ignored) {
        }
    }

    static void showRewarded() {
        try {
            if (admob && admobRewarded != null) {
                RewardedAd ad = admobRewarded;
                admobRewarded = null;
                ad.show(activity, new OnUserEarnedRewardListener() {
                    @Override
                    public void onUserEarnedReward(RewardItem item) {
                        rewarded();
                    }
                });
                preload();
            } else if (startio && startRewarded != null && startRewardedReady) {
                startRewardedReady = false;
                startRewarded.showAd();
                preload();
            }
        } catch (Throwable ignored) {
        }
    }

    private static void rewarded() {
        web.post(new Runnable() {
            @Override
            public void run() {
                web.evaluateJavascript("window.dispatchEvent(new Event('mtreward'));"
                        + "if(typeof window.onMTReward==='function')window.onMTReward();", null);
            }
        });
    }

    /** What an HTML app's own script can call. */
    private static final class Bridge {
        @JavascriptInterface
        public void showInterstitial() {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    Ads.showInterstitial();
                }
            });
        }

        @JavascriptInterface
        public void showRewarded() {
            handler.post(new Runnable() {
                @Override
                public void run() {
                    Ads.showRewarded();
                }
            });
        }

        @JavascriptInterface
        public boolean rewardedReady() {
            return admob ? admobRewarded != null : startRewardedReady;
        }
    }

    static void onResume() {
        if (adView != null) adView.resume();
    }

    static void onPause() {
        if (adView != null) adView.pause();
    }

    static void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (adView != null) adView.destroy();
    }
}
