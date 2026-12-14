package se.segersten.wreckage.statistics;

import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import java.util.regex.Pattern;
import se.segersten.wreckage.statistics.application.GameStatistics;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.containsString;

@SpringBootTest(properties = {"wreckage.statistics.url=jdbc:h2:mem:status-page-test;DB_CLOSE_DELAY=-1", "spring.datasource.url=jdbc:h2:mem:status-page-games;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE"})
@AutoConfigureMockMvc
class StatusPageIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired GameStatistics statistics;

    @Test void publicRetrievalsIncludeCurrentCallAndExcludeOtherRequestsAndInternalReads() throws Exception {
        mvc.perform(get("/status/"))
            .andExpect(status().isOk())
            .andExpect(header().string("Cache-Control", "no-store"))
            .andExpect(content().string(containsString("Started games: <strong>0</strong>")))
            .andExpect(content().string(containsString("Finished games: <strong>0</strong>")))
            .andExpect(content().string(containsString("Status-page calls: <strong>1</strong>")))
            .andExpect(content().string(containsString("Tracking began")))
            .andExpect(content().string(containsString("cannot be reconstructed")));
        var initial = statistics.read();
        assertThat(initial.statusPageCalls()).isEqualTo(1);
        mvc.perform(head("/status/")).andExpect(status().isOk());
        mvc.perform(get("/status")).andExpect(status().is3xxRedirection());
        mvc.perform(get("/games/running")).andExpect(status().isOk());
        mvc.perform(get("/status/missing.css")).andExpect(status().isNotFound());
        mvc.perform(get("/favicon.ico"));
        mvc.perform(get("/status/").accept("application/json")).andExpect(status().isNotAcceptable());
        assertThat(statistics.read()).isEqualTo(initial);
        mvc.perform(get("/status/").header("If-None-Match", "arbitrary"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("Status-page calls: <strong>2</strong>")));
        // Independent simultaneous public callers observe every unique increment in their own response.
        try (var executor = Executors.newFixedThreadPool(8)) {
            var requests = IntStream.range(0, 24).mapToObj(index -> executor.submit(() -> {
                var body = mvc.perform(get("/status/"))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
                var matcher = Pattern.compile("Status-page calls: <strong>([0-9]+)</strong>").matcher(body);
                assertThat(matcher.find()).isTrue();
                return Long.parseLong(matcher.group(1));
            })).toList();
            var counts = new java.util.ArrayList<Long>();
            for (var request : requests) counts.add(request.get());
            assertThat(counts).containsExactlyInAnyOrderElementsOf(java.util.stream.LongStream.rangeClosed(3, 26).boxed().toList());
        }
        var after = statistics.read();
        assertThat(after.statusPageCalls()).isEqualTo(26);
        assertThat(after.groups()).isEqualTo(initial.groups());
        assertThat(after.trackingStartedAt()).isEqualTo(initial.trackingStartedAt());
    }
}
