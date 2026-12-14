// Public API declarations for the standalone ARM64 build. On a Mac use the SDK.
#if __has_include(<UIKit/UIKit.h>)
#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#else
typedef unsigned long NSUInteger;
typedef long NSInteger;
typedef _Bool BOOL;
#define YES ((BOOL)1)
#define NO ((BOOL)0)
#define nil ((id)0)
#define NULL ((void *)0)
typedef struct { double x, y; } CGPoint;
typedef struct { double width, height; } CGSize;
typedef struct { CGPoint origin; CGSize size; } CGRect;
typedef struct { double top, left, bottom, right; } UIEdgeInsets;
typedef NSInteger UIStatusBarStyle;
enum { UIStatusBarStyleLightContent = 1, NSUTF8StringEncoding = 4 };
@class NSString, NSURL, NSData, NSDictionary, NSError, NSURLRequest, NSURLResponse;

__attribute__((objc_root_class))
@interface NSObject
+ (instancetype)alloc;
+ (instancetype)new;
+ (Class)class;
- (instancetype)init;
- (BOOL)isKindOfClass:(Class)type;
@end
@interface NSString : NSObject
@property(readonly) NSUInteger length;
@property(readonly) NSString *lowercaseString, *pathExtension, *stringByStandardizingPath;
- (instancetype)initWithData:(NSData *)data encoding:(NSUInteger)encoding;
- (BOOL)isEqualToString:(NSString *)value;
- (BOOL)hasPrefix:(NSString *)prefix;
- (BOOL)containsString:(NSString *)text;
- (NSString *)stringByAppendingPathComponent:(NSString *)part;
- (NSString *)stringByAppendingString:(NSString *)part;
@end
@interface NSDictionary : NSObject
+ (instancetype)dictionaryWithObjects:(const id [])objects forKeys:(const id [])keys count:(NSUInteger)count;
- (id)objectForKeyedSubscript:(id)key;
- (unsigned long long)fileSize;
@end
@interface NSFileManager : NSObject
+ (instancetype)defaultManager;
- (NSDictionary *)attributesOfItemAtPath:(NSString *)path error:(NSError **)error;
@end
@interface NSNumber : NSObject
- (BOOL)boolValue;
@end
@interface NSData : NSObject
@property(readonly) NSUInteger length;
+ (instancetype)dataWithContentsOfFile:(NSString *)path;
+ (instancetype)dataWithContentsOfURL:(NSURL *)url;
@end
@interface NSURL : NSObject
+ (instancetype)URLWithString:(NSString *)string;
@property(readonly) NSString *path, *scheme, *host, *user, *password;
@end
@interface NSURLRequest : NSObject
+ (instancetype)requestWithURL:(NSURL *)url;
@property(readonly) NSURL *URL;
@end
@interface NSMutableURLRequest : NSURLRequest
@property double timeoutInterval;
- (void)setValue:(NSString *)value forHTTPHeaderField:(NSString *)name;
@end
@interface NSURLResponse : NSObject
@property(readonly) NSURL *URL;
@end
@interface NSHTTPURLResponse : NSURLResponse
@property(readonly) NSInteger statusCode;
- (instancetype)initWithURL:(NSURL *)url statusCode:(NSInteger)status HTTPVersion:(NSString *)version headerFields:(NSDictionary *)headers;
@end
@interface NSURLSessionTask : NSObject
- (void)resume;
@end
@interface NSURLSessionConfiguration : NSObject
+ (instancetype)ephemeralSessionConfiguration;
@property double timeoutIntervalForResource;
@end
@interface NSURLSession : NSObject
+ (instancetype)sessionWithConfiguration:(NSURLSessionConfiguration *)configuration;
- (NSURLSessionTask *)downloadTaskWithRequest:(NSURLRequest *)request completionHandler:(void (^)(NSURL *, NSURLResponse *, NSError *))completion;
@end
@interface NSBundle : NSObject
+ (instancetype)mainBundle;
@property(readonly) NSString *resourcePath;
@end
@interface NSOperationQueue : NSObject
+ (instancetype)mainQueue;
- (void)addOperationWithBlock:(void (^)(void))block;
@end
@interface UIColor : NSObject
+ (instancetype)blackColor;
@end
@interface UIResponder : NSObject @end
@interface UIView : UIResponder
@property CGRect frame;
@property(readonly) CGRect bounds;
@property(readonly) UIEdgeInsets safeAreaInsets;
@property(strong) UIColor *backgroundColor;
- (instancetype)initWithFrame:(CGRect)frame;
- (void)addSubview:(UIView *)view;
@end
@interface UIViewController : UIResponder
@property(strong) UIView *view;
- (void)viewDidLoad;
- (void)viewDidLayoutSubviews;
@end
@interface UIScreen : NSObject
+ (instancetype)mainScreen;
@property(readonly) CGRect bounds;
@end
@interface UIWindow : UIView
@property(strong) UIViewController *rootViewController;
- (void)makeKeyAndVisible;
@end
@protocol UIApplicationDelegate @end
@interface UIApplication : UIResponder
+ (instancetype)sharedApplication;
@property BOOL idleTimerDisabled;
@end
extern int UIApplicationMain(int, char **, NSString *, NSString *);

@protocol WKURLSchemeHandler @end
@protocol WKScriptMessageHandlerWithReply @end
@protocol WKNavigationDelegate @end
@protocol WKURLSchemeTask
@property(readonly) NSURLRequest *request;
- (void)didReceiveResponse:(NSURLResponse *)response;
- (void)didReceiveData:(NSData *)data;
- (void)didFinish;
@end
@interface WKFrameInfo : NSObject
@property(readonly, getter=isMainFrame) BOOL mainFrame;
@property(readonly) NSURLRequest *request;
@end
@interface WKScriptMessage : NSObject
@property(readonly) WKFrameInfo *frameInfo;
@property(readonly) id body;
@end
@interface WKContentWorld : NSObject
+ (instancetype)pageWorld;
@end
@interface WKUserContentController : NSObject
- (void)addScriptMessageHandlerWithReply:(id)handler contentWorld:(WKContentWorld *)world name:(NSString *)name;
@end
@interface WKWebViewConfiguration : NSObject
@property BOOL allowsInlineMediaPlayback;
@property NSUInteger mediaTypesRequiringUserActionForPlayback;
@property(strong) WKUserContentController *userContentController;
- (void)setURLSchemeHandler:(id)handler forURLScheme:(NSString *)scheme;
@end
@interface WKWebView : UIView
- (instancetype)initWithFrame:(CGRect)frame configuration:(WKWebViewConfiguration *)configuration;
@property(weak) id navigationDelegate;
- (id)loadRequest:(NSURLRequest *)request;
- (id)reload;
@end
@interface WKNavigationAction : NSObject
@property(readonly) NSURLRequest *request;
@property(readonly) WKFrameInfo *targetFrame;
@end
typedef NSInteger WKNavigationActionPolicy;
enum { WKNavigationActionPolicyCancel = 0, WKNavigationActionPolicyAllow = 1 };
#endif
