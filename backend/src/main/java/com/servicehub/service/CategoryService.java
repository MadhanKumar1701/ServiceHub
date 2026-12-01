package com.servicehub.service;

import com.servicehub.dto.CategoryRequest;
import com.servicehub.dto.CategoryResponse;
import com.servicehub.entity.ServiceCategory;
import com.servicehub.exception.ApiException;
import com.servicehub.mapper.DtoMapper;
import com.servicehub.repository.ServiceCategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final ServiceCategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public List<CategoryResponse> listActive() {
        return categoryRepository.findAllByActiveTrueOrderByNameAsc()
                .stream().map(DtoMapper::toCategory).toList();
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> listAll() {
        return categoryRepository.findAll().stream()
                .sorted((a, b) -> a.getName().compareToIgnoreCase(b.getName()))
                .map(DtoMapper::toCategory).toList();
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw new ApiException(HttpStatus.CONFLICT, "A category with this name already exists.");
        }
        ServiceCategory category = new ServiceCategory(name, request.description(), request.icon());
        category.setActive(request.active());
        return DtoMapper.toCategory(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest request) {
        ServiceCategory category = categoryRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Category not found."));
        String name = request.name().trim();
        categoryRepository.findByNameIgnoreCase(name).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new ApiException(HttpStatus.CONFLICT, "A category with this name already exists.");
            }
        });
        category.setName(name);
        category.setDescription(request.description());
        category.setIcon(request.icon());
        category.setActive(request.active());
        return DtoMapper.toCategory(categoryRepository.save(category));
    }

    @Transactional(readOnly = true)
    public ServiceCategory getActiveOrThrow(Long id) {
        return categoryRepository.findById(id)
                .filter(ServiceCategory::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Selected service category is not available."));
    }
}
