// Apple App Site Association: lets iOS open myperene.com/reset-password links
// in the Perene app (Universal Links) when it's installed. Team ID W28Q42N5S9,
// bundle com.perene.app. Must be served as JSON with no redirects.
export const dynamic = "force-static";

export function GET() {
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: ["W28Q42N5S9.com.perene.app"],
          components: [{ "/": "/reset-password*", comment: "Password reset links open the app" }],
        },
      ],
    },
  });
}
