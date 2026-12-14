package se.segersten.wreckage.statistics.api;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import se.segersten.wreckage.statistics.application.GameStatistics;

@Controller
public class StatusController {
    private final GameStatistics statistics;
    public StatusController(GameStatistics statistics) { this.statistics = statistics; }

    @GetMapping("/status") public String redirect() { return "redirect:/status/"; }

    @GetMapping(value = "/status/", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> status(jakarta.servlet.http.HttpServletRequest request) {
        var snapshot = "GET".equals(request.getMethod()) ? statistics.retrieveStatusPage() : statistics.read();
        var rows = new StringBuilder();
        for (var group : snapshot.groups()) {
            rows.append("<tr><th scope=\"row\">").append(group.playerCount()).append("</th><td>")
                .append(group.started()).append("</td><td>").append(group.finished()).append("</td></tr>");
        }
        if (snapshot.groups().isEmpty()) rows.append("<tr><td colspan=\"3\">No games have started yet.</td></tr>");
        String page = """
            <!doctype html><html lang="en"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1"><title>Wreckage statistics</title>
            <style>body{font:18px/1.6 system-ui,sans-serif;background:#101916;color:#edf2ed;margin:0;padding:24px}main{max-width:760px;margin:32px auto}h1{color:#f5b642;line-height:1.2}table{width:100%%;border-collapse:collapse;margin:24px 0}th,td{text-align:right;padding:12px 8px;border-bottom:1px solid #53675b}th:first-child{text-align:left}caption{text-align:left;font-weight:bold}p{overflow-wrap:anywhere}time{font-variant-numeric:tabular-nums}</style>
            </head><body><main><h1>Wreckage statistics</h1>
            <p>Started games: <strong>%d</strong><br>Finished games: <strong>%d</strong></p>
            <p>Status-page calls: <strong>%d</strong></p>
            <p>Includes this request, reloads and automated callers.</p>
            <table><caption>Games by player count</caption><thead><tr><th scope="col">Players</th><th scope="col">Started</th><th scope="col">Finished</th></tr></thead><tbody>%s</tbody></table>
            <p>Player count includes humans and bots participating when play starts.</p>
            <p>Tracking began <time datetime="%s">%s (UTC)</time>.</p>
            <p>Initial totals include games available when tracking began. Earlier history already lost cannot be reconstructed.</p>
            <p>Statistics update when you open or refresh this page.</p>
            </main></body></html>
            """.formatted(snapshot.started(), snapshot.finished(), snapshot.statusPageCalls(), rows, snapshot.trackingStartedAt(), snapshot.trackingStartedAt());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.TEXT_HTML).body(page);
    }
}
