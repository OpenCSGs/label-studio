import React, { Component } from "react";
import { useTranslation } from "react-i18next";
import { ErrorWrapper } from "../components/Error/Error";
import { Modal } from "../components/Modal/ModalPopup";
import i18n from "../config/i18n";
import { captureException } from "../config/Sentry";
import { isFF } from "../utils/feature-flags";
import { IMPROVE_GLOBAL_ERROR_MESSAGES } from "../providers/ApiProvider";

export const ErrorContext = React.createContext();

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    // 忽略 ResizeObserver 良性错误，不显示遮罩层
    const msg = error?.message ?? String(error);
    if (/ResizeObserver loop/.test(msg)) {
      return null; // 不更新 state，不显示错误 UI
    }
    return { hasError: true, error };
  }

  componentDidCatch(error, { componentStack }) {
    // 忽略 ResizeObserver 良性错误
    const msg = error?.message ?? String(error);
    if (/ResizeObserver loop/.test(msg)) {
      return;
    }
    console.error(error);

    // Capture the error in Sentry, so we can fix it directly
    // Don't make the users copy and paste the stacktrace, it's not actionable
    // Check if error has sentry_skip property (e.g., from ConfigurationError)
    captureException(error, {
      extra: {
        component_stacktrace: componentStack,
        sentry_skip: error.sentry_skip || false,
      },
    });
    this.setState({
      error,
      hasError: true,
      errorInfo: componentStack,
    });
  }

  render() {
    if (this.state.hasError) {
      const { error, errorInfo } = this.state;

      const goBack = () => {
        // usually this will trigger React Router in the broken app, which is not helpful
        history.back();
        // so we reload app totally on that previous page after some delay for Router's stuff
        setTimeout(() => location.reload(), 32);
      };

      // We will capture the stacktrace in Sentry, so we don't need to show it in the modal
      // It is not actionable to the user, let's not show it
      const stacktrace = isFF(IMPROVE_GLOBAL_ERROR_MESSAGES)
        ? undefined
        : `${errorInfo ? `Component Stack: ${errorInfo}` : ""}\n\n${this.state.error?.stack ?? ""}`;

      return (
        <Modal onHide={() => location.reload()} style={{ width: "60vw" }} visible bare>
          <div style={{ padding: 40 }}>
            <ErrorWrapper
              title={i18n.t("error.runtimeError", { defaultValue: "Runtime error" })}
              message={error}
              stacktrace={stacktrace}
              onGoBack={goBack}
              onReload={() => location.reload()}
            />
          </div>
        </Modal>
      );
    }

    return (
      <ErrorContext.Provider
        value={{
          hasError: this.state.hasError,
          error: this.state.error,
          errorInfo: this.state.errorInfo,
          silence: this.silence,
          unsilence: this.unsilence,
        }}
      >
        {this.props.children}
      </ErrorContext.Provider>
    );
  }
}

export const ErrorUI = () => {
  const { t } = useTranslation();
  const context = React.useContext(ErrorContext);

  return (
    context.hasError && <div className="error">{t("error.errorOccurred", { defaultValue: "Error occurred" })}</div>
  );
};
