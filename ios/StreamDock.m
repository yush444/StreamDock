#import "AppleAPI.h"

static BOOL localPage(NSURL *url) {
    return [url.scheme isEqualToString:@"streamdock"] && [url.host isEqualToString:@"localhost"];
}

static BOOL providerURL(NSURL *url) {
    NSString *scheme = url.scheme.lowercaseString;
    return ([scheme isEqualToString:@"https"] || [scheme isEqualToString:@"http"])
        && url.host.length && !url.user && !url.password;
}

@interface DockBridge : NSObject <WKURLSchemeHandler, WKScriptMessageHandlerWithReply>
@property(strong) NSURLSession *session;
@end

@implementation DockBridge
- (instancetype)init {
    self = [super init];
    if (self) {
        NSURLSessionConfiguration *settings = [NSURLSessionConfiguration ephemeralSessionConfiguration];
        settings.timeoutIntervalForResource = 90;
        _session = [NSURLSession sessionWithConfiguration:settings];
    }
    return self;
}

- (void)webView:(WKWebView *)webView startURLSchemeTask:(id<WKURLSchemeTask>)task {
    NSURL *url = task.request.URL;
    NSString *root = [[[NSBundle mainBundle] resourcePath] stringByAppendingPathComponent:@"web"].stringByStandardizingPath;
    NSString *path = url.path;
    if (!path.length || [path isEqualToString:@"/"] || [path hasPrefix:@"/workspace/"]) {
        path = @"index.html";
    }
    NSString *file = [root stringByAppendingPathComponent:path].stringByStandardizingPath;
    BOOL allowed = localPage(url) && [file hasPrefix:[root stringByAppendingString:@"/"]];
    NSData *data = allowed ? [NSData dataWithContentsOfFile:file] : nil;
    NSDictionary *types = @{
        @"html": @"text/html; charset=utf-8", @"js": @"text/javascript; charset=utf-8",
        @"mjs": @"text/javascript", @"css": @"text/css", @"json": @"application/json",
        @"woff2": @"font/woff2", @"woff": @"font/woff", @"ttf": @"font/ttf",
        @"svg": @"image/svg+xml", @"png": @"image/png", @"jpg": @"image/jpeg",
        @"jpeg": @"image/jpeg", @"webp": @"image/webp", @"gif": @"image/gif",
        @"ico": @"image/x-icon", @"wasm": @"application/wasm",
        @"webmanifest": @"application/manifest+json"
    };
    NSString *type = types[file.pathExtension.lowercaseString] ?: @"application/octet-stream";
    NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:url
        statusCode:data ? 200 : 404 HTTPVersion:@"HTTP/1.1"
        headerFields:@{@"Content-Type":type, @"Access-Control-Allow-Origin":@"*"}];
    [task didReceiveResponse:response];
    if (data.length) [task didReceiveData:data];
    [task didFinish];
}

- (void)webView:(WKWebView *)webView stopURLSchemeTask:(id<WKURLSchemeTask>)task {
    // Bundled assets are returned synchronously, with no outstanding I/O.
}

- (void)userContentController:(WKUserContentController *)controller
      didReceiveScriptMessage:(WKScriptMessage *)message
                 replyHandler:(void (^)(id, NSString *))reply {
    if (!message.frameInfo.isMainFrame || !localPage(message.frameInfo.request.URL)
        || ![message.body isKindOfClass:[NSDictionary class]]) {
        reply(nil, @"Invalid source");
        return;
    }
    NSDictionary *body = message.body;
    NSString *operation = body[@"operation"];
    if (![operation isKindOfClass:[NSString class]]) {
        reply(nil, @"Invalid operation");
        return;
    }
    if ([operation isEqualToString:@"keepAwake"] && [body[@"active"] isKindOfClass:[NSNumber class]]) {
        [UIApplication sharedApplication].idleTimerDisabled = [body[@"active"] boolValue];
        reply(@"", nil);
        return;
    }
    NSString *address = body[@"url"];
    NSString *agent = body[@"userAgent"];
    if (![operation isEqualToString:@"fetch"] || ![address isKindOfClass:[NSString class]]
        || address.length > 16384 || ![agent isKindOfClass:[NSString class]]
        || agent.length > 1024 || [agent containsString:@"\r"] || [agent containsString:@"\n"]) {
        reply(nil, @"Invalid request");
        return;
    }
    NSURL *url = [NSURL URLWithString:address];
    if (!providerURL(url)) {
        reply(nil, @"HTTP or HTTPS URL required");
        return;
    }
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url];
    request.timeoutInterval = 35;
    if (agent.length) [request setValue:agent forHTTPHeaderField:@"User-Agent"];
    [[self.session downloadTaskWithRequest:request completionHandler:
        ^(NSURL *location, NSURLResponse *response, NSError *error) {
            NSString *text = nil;
            if (!error && location && [response isKindOfClass:[NSHTTPURLResponse class]]
                && providerURL(response.URL) && ((NSHTTPURLResponse *)response).statusCode == 200) {
                NSDictionary *attributes = [[NSFileManager defaultManager]
                    attributesOfItemAtPath:location.path error:NULL];
                unsigned long long size = attributes.fileSize;
                if (size && size <= 32 * 1024 * 1024) {
                    NSData *data = [NSData dataWithContentsOfURL:location];
                    if (data.length == size) {
                        text = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
                    }
                }
            }
            [[NSOperationQueue mainQueue] addOperationWithBlock:^{
                reply(text, text ? nil : @"Could not load the playlist or provider response");
            }];
        }] resume];
}
@end

@interface DockController : UIViewController <WKNavigationDelegate>
@property(strong) WKWebView *browser;
@end

@implementation DockController
- (void)viewDidLoad {
    [super viewDidLoad];
    self.view.backgroundColor = [UIColor blackColor];
    WKWebViewConfiguration *configuration = [WKWebViewConfiguration new];
    configuration.allowsInlineMediaPlayback = YES;
    configuration.mediaTypesRequiringUserActionForPlayback = 0;
    DockBridge *bridge = [DockBridge new];
    [configuration setURLSchemeHandler:bridge forURLScheme:@"streamdock"];
    [configuration.userContentController addScriptMessageHandlerWithReply:bridge
        contentWorld:[WKContentWorld pageWorld] name:@"streamDock"];
    self.browser = [[WKWebView alloc] initWithFrame:self.view.bounds configuration:configuration];
    self.browser.navigationDelegate = self;
    [self.view addSubview:self.browser];
    [self.browser loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:@"streamdock://localhost/"]]];
}

- (void)viewDidLayoutSubviews {
    [super viewDidLayoutSubviews];
    UIEdgeInsets inset = self.view.safeAreaInsets;
    CGSize size = self.view.bounds.size;
    self.browser.frame = (CGRect){{inset.left, inset.top},
        {size.width - inset.left - inset.right, size.height - inset.top - inset.bottom}};
}

- (UIStatusBarStyle)preferredStatusBarStyle { return UIStatusBarStyleLightContent; }

- (void)webView:(WKWebView *)webView decidePolicyForNavigationAction:(WKNavigationAction *)action
    decisionHandler:(void (^)(WKNavigationActionPolicy))decision {
    NSURL *url = action.request.URL;
    BOOL trailer = action.targetFrame && !action.targetFrame.isMainFrame
        && [url.scheme isEqualToString:@"https"] && [url.host isEqualToString:@"www.youtube-nocookie.com"];
    decision(localPage(url) || trailer ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView {
    [UIApplication sharedApplication].idleTimerDisabled = NO;
    [webView reload];
}
@end

@interface DockApp : UIResponder <UIApplicationDelegate>
@property(strong) UIWindow *window;
@end

@implementation DockApp
- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options {
    self.window = [[UIWindow alloc] initWithFrame:[UIScreen mainScreen].bounds];
    self.window.rootViewController = [DockController new];
    [self.window makeKeyAndVisible];
    return YES;
}

- (void)applicationDidEnterBackground:(UIApplication *)application {
    application.idleTimerDisabled = NO;
}
@end

int main(int argc, char **argv) {
    @autoreleasepool {
        return UIApplicationMain(argc, argv, nil, @"DockApp");
    }
}
