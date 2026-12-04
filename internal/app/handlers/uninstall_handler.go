package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"
	"websiteApi/internal/app/helpers"
	"websiteApi/internal/app/services"
	"websiteApi/internal/repository/models"
	"websiteApi/pkg/config"

	"github.com/gorilla/mux"
)

const tooManyRequests = "Too many requests"

// maxBodyBytes caps a write request's body; a larger body fails to decode and answers 400.
const maxBodyBytes = 64 << 10

func decodeBody(writer http.ResponseWriter, request *http.Request, into any) error {
	request.Body = http.MaxBytesReader(writer, request.Body, maxBodyBytes)
	return json.NewDecoder(request.Body).Decode(into)
}

// UninstallCreate godoc
// @Summary Save an uninstall answer
// @Description Stores the answer and returns its id and a one-time edit token. An answer without a reason_code that is identical to one stored within 10 seconds returns that row's id and token; an answer with a reason_code always gets a new row. Invalid version, browser, lang, installed and reason_code values are stored as empty strings.
// @Tags extension
// @Accept json
// @Produce json
// @Param uninstall body models.Uninstall true "Uninstall answer"
// @Success 200 {object} map[string]interface{} "id and token"
// @Failure 400 {object} models.HttpError
// @Failure 429 {object} models.HttpError
// @Failure 500 {object} models.HttpError
// @Router /uninstall [post]
func UninstallCreate(limiter *services.RateLimiter, save func(models.Uninstall) (models.Uninstall, models.HttpError)) http.HandlerFunc {
	return func(writer http.ResponseWriter, request *http.Request) {
		if !limiter.Allow() {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError(tooManyRequests, http.StatusTooManyRequests))
			return
		}
		var form models.Uninstall
		if err := decodeBody(writer, request, &form); err != nil {
			helpers.WriteErrorResponse(writer, err, http.StatusBadRequest)
			return
		}
		form = services.CleanUninstall(form)
		if form.Reason == "" || form.ExtensionName == "" {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError("Missing Reason or Extension name parameter", http.StatusBadRequest))
			return
		}
		row, httpErr := save(form)
		if !models.IsHttpErrorEmpty(httpErr) {
			helpers.WriteHttpErrorResponse(writer, httpErr)
			return
		}
		writeJSON(writer, map[string]any{"id": row.ID, "token": row.EditToken})
	}
}

// UninstallUpdate godoc
// @Summary Edit an uninstall answer
// @Description Replaces reason, reason_code, message and contact of an answer within one hour of saving it. Needs the token POST /uninstall returned.
// @Tags extension
// @Accept json
// @Produce json
// @Param id path int true "Answer id"
// @Param edit body services.UninstallEdit true "Edit"
// @Success 200 {object} map[string]interface{} "id"
// @Failure 400 {object} models.HttpError
// @Failure 404 {object} models.HttpError
// @Failure 410 {object} models.HttpError
// @Failure 429 {object} models.HttpError
// @Router /uninstall/{id} [put]
func UninstallUpdate(limiter *services.RateLimiter, edit func(id int, e services.UninstallEdit, now time.Time) models.HttpError) http.HandlerFunc {
	return func(writer http.ResponseWriter, request *http.Request) {
		if !limiter.Allow() {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError(tooManyRequests, http.StatusTooManyRequests))
			return
		}
		id, err := strconv.Atoi(mux.Vars(request)["id"])
		if err != nil {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError("Not found", http.StatusNotFound))
			return
		}
		var body services.UninstallEdit
		if err := decodeBody(writer, request, &body); err != nil {
			helpers.WriteErrorResponse(writer, err, http.StatusBadRequest)
			return
		}
		if body.Reason == "" {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError("Missing Reason parameter", http.StatusBadRequest))
			return
		}
		if httpErr := edit(id, services.CleanEdit(body), time.Now()); !models.IsHttpErrorEmpty(httpErr) {
			helpers.WriteHttpErrorResponse(writer, httpErr)
			return
		}
		writeJSON(writer, map[string]any{"id": id})
	}
}

// UninstallOpenCreate godoc
// @Summary Count an uninstall page open
// @Description Stores one open (extension, version, browser, lang, installed). No answer and no IP address are stored.
// @Tags extension
// @Accept json
// @Param open body models.UninstallOpen true "Open"
// @Success 204
// @Failure 400 {object} models.HttpError
// @Failure 429 {object} models.HttpError
// @Router /uninstall/open [post]
func UninstallOpenCreate(limiter *services.RateLimiter, save func(models.UninstallOpen) models.HttpError) http.HandlerFunc {
	return func(writer http.ResponseWriter, request *http.Request) {
		if !limiter.Allow() {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError(tooManyRequests, http.StatusTooManyRequests))
			return
		}
		var open models.UninstallOpen
		if err := decodeBody(writer, request, &open); err != nil {
			helpers.WriteErrorResponse(writer, err, http.StatusBadRequest)
			return
		}
		open = services.CleanOpen(open)
		if open.ExtensionName == "" || open.Version == "" {
			helpers.WriteHttpErrorResponse(writer, models.NewHttpError("Missing extension name or version", http.StatusBadRequest))
			return
		}
		if httpErr := save(open); !models.IsHttpErrorEmpty(httpErr) {
			helpers.WriteHttpErrorResponse(writer, httpErr)
			return
		}
		writer.WriteHeader(http.StatusNoContent)
	}
}

func writeJSON(writer http.ResponseWriter, body any) {
	writer.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(writer).Encode(body); err != nil {
		helpers.WriteErrorResponse(writer, err, http.StatusInternalServerError)
	}
}

var errDatabaseUnavailable = errors.New("database unavailable")

// UninstallCreateFromDB wires UninstallCreate to the database.
func UninstallCreateFromDB(limiter *services.RateLimiter) http.HandlerFunc {
	return UninstallCreate(limiter, func(form models.Uninstall) (models.Uninstall, models.HttpError) {
		db, err := config.GetDB()
		if err != nil {
			return models.Uninstall{}, models.NewHttpError(errDatabaseUnavailable.Error(), http.StatusInternalServerError)
		}
		return services.SaveUninstall(db, form)
	})
}

// UninstallUpdateFromDB wires UninstallUpdate to the database.
func UninstallUpdateFromDB(limiter *services.RateLimiter) http.HandlerFunc {
	return UninstallUpdate(limiter, func(id int, e services.UninstallEdit, now time.Time) models.HttpError {
		db, err := config.GetDB()
		if err != nil {
			return models.NewHttpError(errDatabaseUnavailable.Error(), http.StatusInternalServerError)
		}
		return services.EditUninstall(db, id, e, now)
	})
}

// UninstallOpenCreateFromDB wires UninstallOpenCreate to the database.
func UninstallOpenCreateFromDB(limiter *services.RateLimiter) http.HandlerFunc {
	return UninstallOpenCreate(limiter, func(open models.UninstallOpen) models.HttpError {
		db, err := config.GetDB()
		if err != nil {
			return models.NewHttpError(errDatabaseUnavailable.Error(), http.StatusInternalServerError)
		}
		return services.SaveOpen(db, open)
	})
}
