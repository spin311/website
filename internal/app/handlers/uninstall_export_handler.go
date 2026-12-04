package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"websiteApi/internal/app/helpers"
	"websiteApi/internal/app/services"
	"websiteApi/internal/repository/models"
	"websiteApi/pkg/config"
)

const readTokenHeader = "X-Read-Token"

// UninstallExport godoc
// @Summary Export uninstall answers
// @Description Token-protected, read-only list of uninstall answers for the owner's collector. Returns 503 when UNINSTALL_READ_TOKEN is not set.
// @Tags extension
// @Produce json
// @Param X-Read-Token header string true "Read token"
// @Param after_id query int false "Only rows with id greater than this (default 0)"
// @Param limit query int false "Maximum rows, 1-1000 (default 1000)"
// @Success 200 {array} services.UninstallExport
// @Failure 400 {object} models.HttpError
// @Failure 401 {object} models.HttpError
// @Failure 503 {object} models.HttpError
// @Router /uninstall/export [get]
func UninstallExport(readToken string, list services.UninstallLister) http.HandlerFunc {
	return exportHandler(readToken, list)
}

// UninstallOpensExport godoc
// @Summary Export uninstall page opens
// @Description Token-protected, read-only list of uninstall page opens (no answers, no IP addresses). Returns 503 when UNINSTALL_READ_TOKEN is not set.
// @Tags extension
// @Produce json
// @Param X-Read-Token header string true "Read token"
// @Param after_id query int false "Only rows with id greater than this (default 0)"
// @Param limit query int false "Maximum rows, 1-1000 (default 1000)"
// @Success 200 {array} services.UninstallOpenExport
// @Failure 400 {object} models.HttpError
// @Failure 401 {object} models.HttpError
// @Failure 503 {object} models.HttpError
// @Router /uninstall/opens/export [get]
func UninstallOpensExport(readToken string, list services.UninstallOpenLister) http.HandlerFunc {
	return exportHandler(readToken, list)
}

// exportHandler checks the read token, parses after_id and limit, and writes
// the rows list returns as JSON. Both exports share it.
func exportHandler[T any](readToken string, list func(afterID, limit int) ([]T, error)) http.HandlerFunc {
	return func(writer http.ResponseWriter, request *http.Request) {
		switch status := services.CheckReadToken(readToken, request.Header.Get(readTokenHeader)); status {
		case http.StatusOK:
		case http.StatusServiceUnavailable:
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError("Export is disabled", status))
			return
		default:
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError("Unauthorized", status))
			return
		}

		afterID, limit, err := services.ParseExportParams(request.URL.Query())
		if err != nil {
			helpers.WriteErrorResponse(writer, err, http.StatusBadRequest)
			return
		}

		rows, err := list(afterID, limit)
		if err != nil {
			helpers.WriteErrorResponse(writer, errors.New("could not read uninstall answers"), http.StatusInternalServerError)
			return
		}
		if rows == nil {
			rows = []T{}
		}
		writer.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(writer).Encode(rows); err != nil {
			helpers.WriteErrorResponse(writer, err, http.StatusInternalServerError)
		}
	}
}

// UninstallExportFromEnv wires the handler to the database and the
// UNINSTALL_READ_TOKEN environment variable.
func UninstallExportFromEnv() http.HandlerFunc {
	token := config.GetEnvString("UNINSTALL_READ_TOKEN")
	return func(writer http.ResponseWriter, request *http.Request) {
		db, err := config.GetDB()
		if err != nil {
			helpers.WriteErrorResponse(writer, errors.New("database unavailable"), http.StatusInternalServerError)
			return
		}
		UninstallExport(token, services.NewUninstallLister(db))(writer, request)
	}
}

// UninstallOpensExportFromEnv is UninstallExportFromEnv for the opens.
func UninstallOpensExportFromEnv() http.HandlerFunc {
	token := config.GetEnvString("UNINSTALL_READ_TOKEN")
	return func(writer http.ResponseWriter, request *http.Request) {
		db, err := config.GetDB()
		if err != nil {
			helpers.WriteErrorResponse(writer, errors.New("database unavailable"), http.StatusInternalServerError)
			return
		}
		UninstallOpensExport(token, services.NewUninstallOpenLister(db))(writer, request)
	}
}
