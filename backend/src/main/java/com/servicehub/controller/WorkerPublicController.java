package com.servicehub.controller;

import com.servicehub.dto.WorkerDetailResponse;
import com.servicehub.dto.WorkerSummaryResponse;
import com.servicehub.service.WorkerService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/workers")
@RequiredArgsConstructor
@Tag(name = "Workers (public)")
public class WorkerPublicController {

    private final WorkerService workerService;

    @GetMapping
    public List<WorkerSummaryResponse> featured() {
        return workerService.featuredWorkers();
    }

    @GetMapping("/search")
    public List<WorkerSummaryResponse> search(@RequestParam(defaultValue = "") String q) {
        return workerService.searchWorkers(q);
    }

    @GetMapping("/suggestions")
    public List<WorkerSummaryResponse> suggestions(@RequestParam(defaultValue = "") String city,
                                                   @RequestParam(defaultValue = "") String pincode,
                                                   @RequestParam(defaultValue = "6") int limit) {
        return workerService.suggestedWorkers(city, pincode, limit);
    }

    @GetMapping("/id/{id}")
    public WorkerDetailResponse detail(@PathVariable Long id) {
        return workerService.publicWorker(id);
    }
}
