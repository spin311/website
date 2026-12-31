package handlers

import (
	"encoding/json"
	"net/http"
	"websiteApi/internal/app/helpers"
	"websiteApi/internal/app/services"
	"websiteApi/internal/repository/models"
)

func GetExtension(cache *services.ExtensionCache) http.HandlerFunc {
	return func(writer http.ResponseWriter, r *http.Request) {
		extensionId := r.URL.Query().Get("id")
		if extensionId == "" {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError("ID param is required", http.StatusBadRequest))
			return
		}

		extension, err := cache.Get(extensionId)
		if err != nil {
			helpers.WriteErrorResponse(writer, err, http.StatusNotFound)
			return
		}
		writer.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(writer).Encode(extension); err != nil {
			helpers.WriteErrorResponse(writer, err, http.StatusInternalServerError)
		}
	}
}
