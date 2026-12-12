// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Vietnamese (`vi`).
class AppLocalizationsVi extends AppLocalizations {
  AppLocalizationsVi([String locale = 'vi']) : super(locale);

  @override
  String get navWorkout => 'Tập luyện';

  @override
  String get navHistory => 'Lịch sử';

  @override
  String get navProfile => 'Hồ sơ';

  @override
  String get navSettings => 'Cài đặt';

  @override
  String get cancel => 'Hủy';

  @override
  String get delete => 'Xóa';

  @override
  String get ok => 'OK';

  @override
  String get retry => 'Thử lại';

  @override
  String get choose => 'Chọn';

  @override
  String get minutesUnit => 'phút';

  @override
  String get savingButton => 'ĐANG LƯU...';

  @override
  String get sourceManual => 'tự đặt';

  @override
  String get sourceEstimated => 'ước tính';

  @override
  String get mealSubtitle =>
      'Tạo thực đơn từ hồ sơ và mục tiêu đã lưu trên máy.';

  @override
  String get mealProfileRequiredTitle => 'Thiết lập hồ sơ trước';

  @override
  String get mealProfileRequiredBody =>
      'Chọn mục tiêu và lưu thông tin cơ thể trong tab Hồ sơ.';

  @override
  String get mealOpenProfile => 'MỞ HỒ SƠ';

  @override
  String mealProfileSummary(String weight, String height, String age) {
    return '$weight kg • $height cm • $age tuổi';
  }

  @override
  String get caloriesPerDay => 'Calo/ngày';

  @override
  String get proteinPerDay => 'Protein/ngày';

  @override
  String targetSources(String calories, String protein) {
    return 'Calo: $calories • Protein: $protein';
  }

  @override
  String get mealEditProfile => 'Sửa hồ sơ và mục tiêu';

  @override
  String get mealGenerate => 'TẠO THỰC ĐƠN';

  @override
  String get mealSave => 'LƯU THỰC ĐƠN';

  @override
  String get mealSaved => 'Đã lưu thực đơn.';

  @override
  String get mealSaveFailed => 'Không lưu được thực đơn. Hãy thử lại.';

  @override
  String get profileLoadFailed => 'Không tải được hồ sơ đã lưu. Hãy thử lại.';

  @override
  String get mealTargetsTitle => 'Mục tiêu của thực đơn';

  @override
  String get targetLabel => 'Mục tiêu';

  @override
  String get mealComparisonTitle => 'Đối chiếu thực đơn';

  @override
  String get mealWithinTarget => 'Trong khoảng mục tiêu';

  @override
  String get mealOutsideTarget => 'Chưa đạt khoảng mục tiêu';

  @override
  String get caloriesLabel => 'Calo';

  @override
  String get proteinLabel => 'Protein';

  @override
  String comparisonDifference(String difference, String unit, String percent) {
    return 'Lệch $difference $unit ($percent%)';
  }

  @override
  String get mealToleranceNote =>
      'Mốc đối chiếu: calo ±5%, protein từ −10% đến +20%. Thực đơn gợi ý chưa phải lượng bạn đã ăn.';

  @override
  String get mealsTitle => 'Các bữa ăn';

  @override
  String get breakfast => 'Bữa sáng';

  @override
  String get lunch => 'Bữa trưa';

  @override
  String get dinner => 'Bữa tối';

  @override
  String get workoutSubtitle =>
      'Gợi ý bài tập theo nhóm cơ, trình độ và thời gian bạn có.';

  @override
  String get trainingSetup => 'Thiết lập buổi tập';

  @override
  String get workoutSplit => 'Nhóm bài tập (split)';

  @override
  String get splitPush => 'Push · Ngực, vai, tay sau';

  @override
  String get splitPull => 'Pull · Lưng, xô, tay trước';

  @override
  String get splitLegs => 'Legs · Đùi, mông, bắp chân';

  @override
  String get splitCore => 'Core · Cơ bụng';

  @override
  String get experienceLevel => 'Trình độ';

  @override
  String get levelBeginner => 'Mới bắt đầu';

  @override
  String get levelIntermediate => 'Trung bình';

  @override
  String get levelPro => 'Nâng cao';

  @override
  String levelOption(String level, String count) {
    return '$level • tối đa $count bài';
  }

  @override
  String get availableTime => 'Thời gian có (phút)';

  @override
  String get availableTimeError => 'Nhập từ 15 đến 180 phút.';

  @override
  String get workoutGenerate => 'TẠO BUỔI TẬP';

  @override
  String get workoutSave => 'LƯU BUỔI TẬP';

  @override
  String get workoutSaved => 'Đã lưu buổi tập.';

  @override
  String get workoutSaveFailed => 'Không lưu được buổi tập.';

  @override
  String get exerciseLogSaveFailed => 'Không lưu được kết quả bài tập.';

  @override
  String get nextSessionTitle => 'Gợi ý cho buổi sau';

  @override
  String nextSessionSummary(String weight, String reps) {
    return '$weight kg • 3 hiệp • mục tiêu $reps lần';
  }

  @override
  String get overloadIncreaseWeight =>
      'Bạn đã hoàn thành 3×12 với mức gắng sức vừa phải. Buổi sau tăng thêm 2,5 kg và bắt đầu lại trong khoảng 8–12 lần.';

  @override
  String get overloadMaintainWeight =>
      'Bạn đã hoàn thành 3×12 nhưng thấy rất nặng. Giữ nguyên mức tạ thêm một buổi trước khi tăng.';

  @override
  String get overloadDecreaseWeight =>
      'Số lần chưa đạt khoảng mục tiêu. Giảm 2,5 kg và ưu tiên kỹ thuật có kiểm soát.';

  @override
  String get overloadIncreaseReps =>
      'Giữ nguyên mức tạ và cố gắng tăng số lần cho đến khi cả ba hiệp đạt 12 lần.';

  @override
  String get sessionSummary => 'Tóm tắt buổi tập';

  @override
  String get estimatedLabel => 'Ước tính';

  @override
  String get exercisesLabel => 'Số bài';

  @override
  String remainingTimeNote(String minutes) {
    return 'Còn $minutes phút cho khởi động, nghỉ giữa hiệp, giãn cơ hoặc cardio.';
  }

  @override
  String levelFallbackNote(String requested, String used) {
    return 'Dữ liệu cho trình độ $requested còn ít. Buổi tập này gồm bài ở mức: $used.';
  }

  @override
  String get exerciseSequence => 'Danh sách bài tập';

  @override
  String get noExerciseData => 'Không có dữ liệu bài tập.';

  @override
  String exerciseDetails(String muscle, String equipment, String minutes) {
    return '$muscle • $equipment • $minutes phút';
  }

  @override
  String get logResult => 'Ghi kết quả';

  @override
  String get savingResult => 'Đang lưu kết quả';

  @override
  String logExerciseTitle(String name) {
    return 'Ghi kết quả: $name';
  }

  @override
  String get progressionModel =>
      'Mô hình tăng tiến: 3 hiệp, mỗi hiệp 8–12 lần.';

  @override
  String get currentLoadKg => 'Mức tạ hiện tại (kg)';

  @override
  String get currentLoadError => 'Nhập mức tạ từ 0 đến 1000 kg.';

  @override
  String setLabel(String number) {
    return 'Hiệp $number';
  }

  @override
  String get difficulty => 'Độ khó';

  @override
  String get difficultyEasy => 'Dễ';

  @override
  String get difficultyModerate => 'Vừa sức';

  @override
  String get difficultyHard => 'Khó';

  @override
  String get difficultyFailure => 'Kiệt sức (failure)';

  @override
  String get calculate => 'Tính toán';

  @override
  String get historyLoadFailed => 'Không tải được lịch sử trên máy.';

  @override
  String get clearAllHistory => 'Xóa toàn bộ lịch sử';

  @override
  String get clearAllTitle => 'Xóa toàn bộ lịch sử?';

  @override
  String get clearAllBody =>
      'Toàn bộ thực đơn, buổi tập và nhật ký tăng tiến đã lưu sẽ bị xóa. Hồ sơ và lịch sử cân nặng vẫn được giữ lại.';

  @override
  String get clearAllFailed => 'Không xóa được lịch sử trên máy.';

  @override
  String get historyMealPlans => 'THỰC ĐƠN';

  @override
  String get historyWorkoutPlans => 'BUỔI TẬP';

  @override
  String get historyOverloadLogs => 'NHẬT KÝ TĂNG TIẾN';

  @override
  String get savedMealPlan => 'THỰC ĐƠN ĐÃ LƯU';

  @override
  String get savedWorkout => 'BUỔI TẬP ĐÃ LƯU';

  @override
  String get savedMealCorrupted =>
      'Thực đơn đã lưu bị thiếu hoặc hỏng dữ liệu.';

  @override
  String get savedWorkoutCorrupted =>
      'Buổi tập đã lưu bị thiếu hoặc hỏng dữ liệu.';

  @override
  String get noMealPlans => 'Chưa có thực đơn nào được lưu.';

  @override
  String get noWorkoutPlans => 'Chưa có buổi tập nào được lưu.';

  @override
  String get noExerciseLogs => 'Chưa có nhật ký bài tập.';

  @override
  String get progressTitle => 'TIẾN BỘ THEO BÀI TẬP';

  @override
  String get progressNeedTwo => 'Ghi bài này ít nhất 2 lần để thấy biểu đồ.';

  @override
  String progressSummary(
      String first, String last, String firstVolume, String lastVolume) {
    return 'Mức tạ: $first → $last kg. Khối lượng 3 hiệp (tạ × số lần): $firstVolume → $lastVolume kg.';
  }

  @override
  String progressRepsSummary(String first, String last) {
    return 'Tổng số lần 3 hiệp: $first → $last.';
  }

  @override
  String get progressRepsUnit => 'lần';

  @override
  String progressChartSemantics(String exercise, String count, String firstDate,
      String first, String lastDate, String last, String unit) {
    return 'Biểu đồ $exercise, $count lần ghi. Từ $firstDate: $first $unit đến $lastDate: $last $unit. Các lần ghi được liệt kê bên dưới.';
  }

  @override
  String deleteRecordTitle(String record) {
    return 'Xóa $record?';
  }

  @override
  String get deleteRecordBody => 'Không thể khôi phục bản ghi sau khi xóa.';

  @override
  String get deleteRecordFailed => 'Không xóa được bản ghi đã chọn.';

  @override
  String get recordMealPlan => 'thực đơn';

  @override
  String get recordWorkoutPlan => 'buổi tập';

  @override
  String get recordExerciseLog => 'nhật ký bài tập';

  @override
  String get deleteMealPlan => 'Xóa thực đơn';

  @override
  String get deleteWorkoutPlan => 'Xóa buổi tập';

  @override
  String get deleteExerciseLog => 'Xóa nhật ký bài tập';

  @override
  String mealHistoryTitle(String calories, String protein) {
    return '$calories kcal • $protein g protein';
  }

  @override
  String workoutHistorySubtitle(String minutes, String date) {
    return '$minutes phút • $date';
  }

  @override
  String exerciseLogSubtitle(String weight, String reps, String nextWeight,
      String nextReps, String date) {
    return '$weight kg • $reps lần\nBuổi sau: $nextWeight kg • mục tiêu $nextReps lần\n$date';
  }

  @override
  String get profileDisclaimer =>
      'Ước tính dành cho người trưởng thành từ 18 tuổi. Nhu cầu thực tế có thể khác; đây không phải chỉ định y khoa.';

  @override
  String get personalInfo => 'Thông tin cá nhân';

  @override
  String get age => 'Tuổi';

  @override
  String get ageError => 'Nhập tuổi từ 18 đến 100.';

  @override
  String get male => 'Nam';

  @override
  String get female => 'Nữ';

  @override
  String get heightName => 'Chiều cao';

  @override
  String get weightName => 'Cân nặng';

  @override
  String get activityLevel => 'Mức vận động';

  @override
  String activitySedentary(String factor) {
    return 'Hầu như không tập, ngồi nhiều · ×$factor';
  }

  @override
  String activityLight(String factor) {
    return 'Tập 1–3 buổi/tuần · ×$factor';
  }

  @override
  String activityModerate(String factor) {
    return 'Tập 3–5 buổi/tuần · ×$factor';
  }

  @override
  String activityActive(String factor) {
    return 'Tập 6–7 buổi/tuần · ×$factor';
  }

  @override
  String activityVeryActive(String factor) {
    return 'Tập 2 buổi/ngày, hoặc làm việc nặng · ×$factor';
  }

  @override
  String get goal => 'Mục tiêu';

  @override
  String get goalLose => 'Giảm mỡ';

  @override
  String get goalMaintain => 'Giữ cân';

  @override
  String get goalGain => 'Tăng cân';

  @override
  String get estimateFormula =>
      'Ước tính: BMR theo Mifflin–St Jeor; TDEE = BMR × mức vận động. Calo giảm/giữ/tăng cân = 90%/100%/110% TDEE. Protein = 1,8 g × cân nặng (kg).';

  @override
  String get manualCalories => 'Calo tự đặt (kcal/ngày)';

  @override
  String get manualProtein => 'Protein tự đặt (g/ngày)';

  @override
  String numberInvalid(String name) {
    return 'Nhập $name hợp lệ.';
  }

  @override
  String numberPositiveMax(String name, String max) {
    return '$name phải lớn hơn 0 và không quá $max.';
  }

  @override
  String numberRange(String name, String min, String max) {
    return '$name phải từ $min đến $max.';
  }

  @override
  String get targetsInvalidHint =>
      'Nhập thông tin và mục tiêu hợp lệ để xem ước tính. Năng lượng từ protein (4 kcal/g) không vượt tổng calo.';

  @override
  String get estimatedCalories => 'Calo ước tính';

  @override
  String get estimatedProtein => 'Protein ước tính';

  @override
  String get saveProfile => 'Lưu hồ sơ';

  @override
  String get savingProfile => 'Đang lưu...';

  @override
  String get profileSaved => 'Đã lưu hồ sơ và mục tiêu.';

  @override
  String get profileSaveFailed => 'Không thể lưu hồ sơ. Vui lòng thử lại.';

  @override
  String get targetErrorProteinEnergy =>
      'Năng lượng từ protein (4 kcal/g) không được vượt tổng calo. Hãy điều chỉnh mục tiêu calo hoặc protein.';

  @override
  String get targetErrorCalorieRange =>
      'Mục tiêu calo nằm ngoài khoảng ứng dụng hỗ trợ (1.000–10.000 kcal). Kiểm tra hồ sơ hoặc tự nhập mục tiêu phù hợp.';

  @override
  String get targetErrorProteinRange =>
      'Mục tiêu protein phải lớn hơn 0 và không quá 500 g. Kiểm tra hồ sơ hoặc tự nhập mục tiêu.';

  @override
  String get targetErrorGeneric =>
      'Thông tin chưa cho ước tính hợp lệ. Kiểm tra tuổi, chiều cao, cân nặng và mục tiêu.';

  @override
  String get weightTracking => 'Theo dõi cân nặng';

  @override
  String get noWeights => 'Chưa có lần ghi cân nặng. Lưu hồ sơ để bắt đầu.';

  @override
  String latestWeight(String weight, String date) {
    return 'Gần nhất: $weight kg · $date';
  }

  @override
  String weightChange(String change, String from, String to) {
    return 'Thay đổi: $change kg từ $from đến $to';
  }

  @override
  String get logWeight => 'Ghi cân nặng';

  @override
  String get weightHistoryNote =>
      'Mỗi ngày lưu một giá trị; ghi lại cùng ngày sẽ cập nhật giá trị đó. Biểu đồ hiển thị tối đa 90 lần ghi gần nhất.';

  @override
  String editWeightTooltip(String date) {
    return 'Sửa cân nặng ngày $date';
  }

  @override
  String deleteWeightTooltip(String date) {
    return 'Xóa cân nặng ngày $date';
  }

  @override
  String weightSaved(String date) {
    return 'Đã lưu cân nặng ngày $date.';
  }

  @override
  String get weightSaveFailed => 'Không thể lưu cân nặng. Vui lòng thử lại.';

  @override
  String get deleteWeightTitle => 'Xóa lần ghi cân nặng?';

  @override
  String get weightDeleted => 'Đã xóa lần ghi cân nặng.';

  @override
  String get weightDeleteFailed => 'Không thể xóa cân nặng. Vui lòng thử lại.';

  @override
  String get editWeight => 'Sửa cân nặng';

  @override
  String get weightKg => 'Cân nặng (kg)';

  @override
  String get weightValueError => 'Nhập cân nặng lớn hơn 0 và không quá 500 kg.';

  @override
  String get weighInDateField => 'Ngày cân (ngày/tháng/năm)';

  @override
  String get weighInDate => 'Ngày cân';

  @override
  String get chooseWeighInDate => 'Chọn ngày cân';

  @override
  String get datePickerFuture => 'Chọn ngày không sau hôm nay.';

  @override
  String get datePickerInvalid => 'Nhập ngày hợp lệ.';

  @override
  String get dateFormatError => 'Nhập ngày theo dạng ngày/tháng/năm.';

  @override
  String get dateAfterToday => 'Ngày cân không được sau hôm nay.';

  @override
  String get saveWeight => 'Lưu cân nặng';

  @override
  String weightChartSemantics(String count, String firstDate,
      String firstWeight, String lastDate, String lastWeight) {
    return 'Biểu đồ $count lần ghi cân nặng. Từ $firstDate: $firstWeight kg đến $lastDate: $lastWeight kg. Các giá trị được liệt kê bên dưới.';
  }

  @override
  String get settingsTitle => 'CÀI ĐẶT';

  @override
  String get languageTitle => 'Ngôn ngữ';

  @override
  String get interfaceStyle => 'Giao diện';

  @override
  String get styleCyan => 'Xanh lơ';

  @override
  String get styleBlue => 'Xanh dương';

  @override
  String get styleGreen => 'Xanh lá';

  @override
  String get styleOrange => 'Cam';

  @override
  String get styleDarkBackground => 'Nền tối';

  @override
  String get styleLightBackground => 'Nền sáng';

  @override
  String get errorDataUnavailable =>
      'Không đọc được dữ liệu thực phẩm và bài tập đi kèm ứng dụng.';

  @override
  String get errorMealNotFound =>
      'Không tìm được thực đơn phù hợp với mục tiêu hiện tại. Hãy thử lại hoặc điều chỉnh mục tiêu.';

  @override
  String get errorWorkoutNotFound =>
      'Không có bài tập phù hợp với lựa chọn này. Hãy thử thời gian dài hơn hoặc nhóm bài khác.';

  @override
  String get errorInvalidInput => 'Dữ liệu nhập chưa hợp lệ. Hãy kiểm tra lại.';

  @override
  String get errorUnknown => 'Không tạo được gợi ý trên máy. Hãy thử lại.';

  @override
  String get muscleAbdominals => 'Cơ bụng';

  @override
  String get muscleAbductors => 'Cơ dạng hông';

  @override
  String get muscleAdductors => 'Cơ khép đùi';

  @override
  String get muscleBiceps => 'Tay trước';

  @override
  String get muscleCalves => 'Bắp chân';

  @override
  String get muscleChest => 'Ngực';

  @override
  String get muscleForearms => 'Cẳng tay';

  @override
  String get muscleGlutes => 'Mông';

  @override
  String get muscleHamstrings => 'Đùi sau';

  @override
  String get muscleLats => 'Cơ xô';

  @override
  String get muscleLowerBack => 'Lưng dưới';

  @override
  String get muscleMiddleBack => 'Lưng giữa';

  @override
  String get muscleQuadriceps => 'Đùi trước';

  @override
  String get muscleShoulders => 'Vai';

  @override
  String get muscleTraps => 'Cơ cầu vai';

  @override
  String get muscleTriceps => 'Tay sau';

  @override
  String get equipmentBarbell => 'Tạ đòn';

  @override
  String get equipmentBodyOnly => 'Không dụng cụ';

  @override
  String get equipmentCable => 'Máy cáp';

  @override
  String get equipmentDumbbell => 'Tạ đơn';

  @override
  String get equipmentEzCurlBar => 'Thanh EZ';

  @override
  String get equipmentKettlebells => 'Tạ ấm';

  @override
  String get equipmentMachine => 'Máy tập';

  @override
  String get equipmentOther => 'Khác';

  @override
  String get navDiary => 'Nhật ký';

  @override
  String get mealSnack => 'Bữa phụ';

  @override
  String get diarySubtitle =>
      'Ghi lại những gì bạn đã ăn và so với mục tiêu trong hồ sơ.';

  @override
  String get diaryToday => 'Hôm nay';

  @override
  String get diaryPreviousDay => 'Ngày trước';

  @override
  String get diaryNextDay => 'Ngày sau';

  @override
  String get diaryEaten => 'Đã ăn';

  @override
  String diaryCaloriesProgress(String eaten, String target) {
    return '$eaten / $target kcal';
  }

  @override
  String diaryProteinProgress(String eaten, String target) {
    return '$eaten / $target g protein';
  }

  @override
  String diaryRemaining(String value) {
    return 'Còn $value kcal so với mục tiêu';
  }

  @override
  String diaryOver(String value) {
    return 'Vượt mục tiêu $value kcal';
  }

  @override
  String get diaryNoTarget => 'Lưu hồ sơ để so với mục tiêu calo và protein.';

  @override
  String diaryMacros(String carbs, String fat) {
    return 'Carb $carbs g • Chất béo $fat g';
  }

  @override
  String get diaryEmptyMeal => 'Chưa ghi món nào.';

  @override
  String get diaryAddFood => 'THÊM MÓN';

  @override
  String get diaryAddTitle => 'Thêm món vào nhật ký';

  @override
  String get diaryMealSlot => 'Bữa';

  @override
  String get diaryFromDataset => 'Từ dữ liệu';

  @override
  String get diaryCustom => 'Tự nhập';

  @override
  String get diaryFoodSearch => 'Tìm thực phẩm';

  @override
  String get diaryFoodRequired => 'Chọn một thực phẩm trong danh sách.';

  @override
  String get diaryGrams => 'Khối lượng (g)';

  @override
  String get diaryGramsError =>
      'Nhập khối lượng lớn hơn 0 và không quá 5000 g.';

  @override
  String get diaryOptionalGrams => 'Khối lượng (g, không bắt buộc)';

  @override
  String get diaryCustomName => 'Tên món';

  @override
  String get diaryCustomNameError => 'Nhập tên món.';

  @override
  String get diaryCustomCalories => 'Calo (kcal)';

  @override
  String get diaryCustomCaloriesError => 'Nhập calo từ 0 đến 10000.';

  @override
  String get diaryProteinLabel => 'Protein (g)';

  @override
  String get diaryCarbsLabel => 'Carb (g)';

  @override
  String get diaryFatLabel => 'Chất béo (g)';

  @override
  String get diaryMacroError => 'Từ 0 đến 1000 g.';

  @override
  String diaryPreview(String calories, String protein) {
    return 'Ước tính: $calories kcal • $protein g protein';
  }

  @override
  String get diarySave => 'Thêm vào nhật ký';

  @override
  String diaryEntryDetails(String grams, String calories, String protein) {
    return '$grams g • $calories kcal • $protein g protein';
  }

  @override
  String diaryEntryDetailsNoGrams(String calories, String protein) {
    return '$calories kcal • $protein g protein';
  }

  @override
  String get diaryAdded => 'Đã thêm vào nhật ký.';

  @override
  String get diaryDeleted => 'Đã xóa món khỏi nhật ký.';

  @override
  String get diaryUndo => 'Hoàn tác';

  @override
  String get diaryDeleteEntry => 'Xóa món';

  @override
  String get diaryLoadFailed => 'Không tải được nhật ký. Hãy thử lại.';

  @override
  String get diarySaveFailed => 'Không lưu được nhật ký. Hãy thử lại.';

  @override
  String get mealLogPlan => 'GHI VÀO NHẬT KÝ HÔM NAY';

  @override
  String get mealPlanLogged => 'Đã ghi thực đơn vào nhật ký hôm nay.';

  @override
  String get mealPlanAlreadyLogged => 'ĐÃ GHI VÀO NHẬT KÝ';

  @override
  String get navToday => 'Hôm nay';

  @override
  String get navFood => 'Ăn uống';

  @override
  String get navScan => 'Quét';

  @override
  String get tabMealPlan => 'Thực đơn';

  @override
  String get tabSaved => 'Đã lưu';

  @override
  String get tabWorkoutPlan => 'Buổi tập';

  @override
  String get todayTitle => 'HÔM NAY';

  @override
  String get todayLoadFailed =>
      'Không tải được dữ liệu hôm nay. Kéo xuống để thử lại.';

  @override
  String get todayOpenDiary => 'Mở nhật ký';

  @override
  String todayWeightWeek(String change, String date) {
    return 'Thay đổi so với $date: $change kg';
  }

  @override
  String get todayNoExercise => 'Hôm nay chưa ghi bài tập nào.';

  @override
  String todayExercisesLogged(String count) {
    return 'Đã ghi $count bài tập hôm nay';
  }

  @override
  String todayLastWorkout(String plan, String date) {
    return 'Buổi tập gần nhất: $plan · $date';
  }

  @override
  String get scanTitle => 'Quét món';

  @override
  String get scanManual => 'Ghi món thủ công';

  @override
  String get dataTitle => 'Dữ liệu';

  @override
  String get historyCleared => 'Đã xóa lịch sử thực đơn và buổi tập.';

  @override
  String get scanModelPending =>
      'Nhận diện tự động đang được huấn luyện. Tạm thời bạn chọn món sau khi chụp.';

  @override
  String get scanTakePhoto => 'Chụp ảnh';

  @override
  String get scanPickGallery => 'Chọn từ thư viện';

  @override
  String get scanPickFailed => 'Không mở được camera hoặc thư viện ảnh.';

  @override
  String get scanDataFailed =>
      'Không đọc được dữ liệu món Việt đi kèm ứng dụng.';

  @override
  String get scanResultTitle => 'Kết quả quét';

  @override
  String get scanDishTitle => 'Món ăn';

  @override
  String get scanChooseDish => 'Chọn món';

  @override
  String get scanOtherDish => 'Món khác';

  @override
  String get scanNoGuess => 'Chưa nhận ra món, hãy chọn món đúng với ảnh.';

  @override
  String get scanLowConfidence => 'Ứng dụng chưa chắc chắn, hãy chọn đúng món.';

  @override
  String get scanComponentsTitle => 'Thành phần';

  @override
  String get scanMaybe => 'Có thể có';

  @override
  String get scanAddComponent => 'Thêm thành phần';

  @override
  String get scanNoNutrition => 'chưa có số liệu';

  @override
  String get scanUnitFallback => 'phần';

  @override
  String scanDecrease(String name) {
    return 'Giảm $name';
  }

  @override
  String scanIncrease(String name) {
    return 'Tăng $name';
  }

  @override
  String scanMissingNutrition(String names) {
    return 'Chưa có số liệu dinh dưỡng cho: $names. Bỏ chọn các phần này hoặc bổ sung số liệu để ghi vào nhật ký.';
  }

  @override
  String scanTotal(String calories, String protein) {
    return 'Tổng: $calories kcal • $protein g protein';
  }

  @override
  String get scanNothingSelected => 'Chọn ít nhất một thành phần.';

  @override
  String get scanSave => 'Ghi vào nhật ký';

  @override
  String get scanFrameHint => 'Đặt dĩa hoặc tô vào giữa khung';

  @override
  String get scanClose => 'Đóng';

  @override
  String get scanTorchOn => 'Bật đèn';

  @override
  String get scanTorchOff => 'Tắt đèn';

  @override
  String get scanGalleryShort => 'Thư viện';

  @override
  String get scanManualShort => 'Ghi tay';

  @override
  String get scanCaptureFailed => 'Không chụp được ảnh. Hãy thử lại.';

  @override
  String get scanCameraDenied =>
      'MacroRunner chưa được phép dùng camera. Bạn có thể cấp quyền trong Cài đặt của điện thoại, hoặc chọn ảnh có sẵn.';

  @override
  String get scanNoCamera =>
      'Không mở được camera. Bạn vẫn có thể chọn ảnh có sẵn hoặc ghi món thủ công.';

  @override
  String get scanRetryCamera => 'Thử mở camera lại';

  @override
  String get dailyTargetsTitle => 'Mục tiêu mỗi ngày';

  @override
  String get howCalculated => 'Cách tính';

  @override
  String get customCalories => 'Tự đặt calo';

  @override
  String get customProtein => 'Tự đặt protein';

  @override
  String get heightShort => 'Cao (cm)';

  @override
  String get weightShort => 'Nặng (kg)';

  @override
  String get genderShort => 'Giới tính';

  @override
  String showAllWeights(String count) {
    return 'Xem tất cả ($count)';
  }

  @override
  String get showFewerWeights => 'Thu gọn';

  @override
  String get goalLoseShort => 'Giảm mỡ';

  @override
  String get goalMaintainShort => 'Giữ cân';

  @override
  String get goalGainShort => 'Tăng cân';

  @override
  String get processingButton => 'ĐANG XỬ LÝ...';

  @override
  String get planAlreadySaved => 'ĐÃ LƯU';

  @override
  String proteinGrams(String value) {
    return '$value g protein';
  }

  @override
  String mealTotalKcal(String kcal) {
    return '$kcal kcal';
  }

  @override
  String mealMacroLine(String kcal, String protein, String carbs, String fat) {
    return '$kcal kcal • protein $protein g • tinh bột $carbs g • béo $fat g';
  }

  @override
  String get repsRange => 'Nhập từ 0 đến 30';

  @override
  String get overloadConfirmIncrease =>
      'Lần đầu hoàn thành 3×12 nhẹ nhàng ở mức tạ này. Tập lại mức này thêm một buổi; nếu vẫn nhẹ nhàng thì tăng 2,5 kg.';

  @override
  String get overloadBodyweightReps =>
      'Bạn đã hoàn thành 3×12 không cần tạ. Buổi sau thêm 2 lần mỗi hiệp, hoặc chuyển sang biến thể khó hơn.';

  @override
  String get overloadBodyweightDecrease =>
      'Số lần chưa đạt khoảng mục tiêu. Nhắm 8 lần đúng kỹ thuật mỗi hiệp, hoặc dùng biến thể dễ hơn.';

  @override
  String get scanNotInApp =>
      'Có vẻ món này chưa có trong app. Hãy chọn món gần nhất, hoặc tự nhập ở Nhật ký.';

  @override
  String get scanRecognizing => 'Đang nhận diện món…';

  @override
  String get scanPortion => 'Khẩu phần cả món';

  @override
  String scanSuggestions(int count) {
    return 'Có thể có thêm ($count)';
  }

  @override
  String scanSuggestionsChosen(int count, int chosen) {
    return 'Có thể có thêm ($count) · đã chọn $chosen';
  }

  @override
  String scanMacroGrams(String carbs, String fat) {
    return 'Carb $carbs g · Béo $fat g';
  }

  @override
  String scanTiming(String total, String photo, String model) {
    return 'Nhận diện trong $total s (ảnh $photo s · model $model s)';
  }

  @override
  String get diaryFavorites => 'Yêu thích';

  @override
  String get diaryRecent => 'Gần đây';

  @override
  String get diaryQuickHint => 'Chạm một món để thêm ngay vào bữa đã chọn.';

  @override
  String diaryQuickChip(String name, String calories) {
    return '$name · $calories kcal';
  }

  @override
  String get diaryFavoriteAdd => 'Thêm vào yêu thích';

  @override
  String get diaryFavoriteRemove => 'Bỏ khỏi yêu thích';

  @override
  String diaryFavoriteAdded(String name) {
    return 'Đã thêm $name vào yêu thích.';
  }

  @override
  String diaryFavoriteRemoved(String name) {
    return 'Đã bỏ $name khỏi yêu thích.';
  }

  @override
  String get diaryCopyToToday => 'Chép bữa này sang hôm nay';

  @override
  String diaryRepeatYesterday(String count, String calories) {
    return 'Ăn giống hôm qua ($count món · $calories kcal)';
  }

  @override
  String diaryCopied(String count) {
    return 'Đã chép $count món.';
  }

  @override
  String lastSessionLine(String date, String weight, String reps) {
    return 'Lần trước ($date): $weight kg × $reps';
  }

  @override
  String lastSessionSuggestion(String weight, String reps) {
    return 'Gợi ý hôm nay: $weight kg × $reps lần';
  }

  @override
  String restTimerFor(String name) {
    return 'Bấm giờ nghỉ: $name';
  }

  @override
  String logResultFor(String name) {
    return 'Ghi kết quả: $name';
  }

  @override
  String get restTimerStart => 'Bấm giờ nghỉ';

  @override
  String restTimerLabel(String time) {
    return 'Nghỉ $time';
  }

  @override
  String get restTimerDone => 'Hết giờ nghỉ, vào hiệp tiếp!';

  @override
  String get restTimerMore => 'Thêm 15 giây';

  @override
  String get restTimerLess => 'Bớt 15 giây';

  @override
  String get restTimerStop => 'Dừng bấm giờ';

  @override
  String get adaptiveTdeeTitle => 'TDEE theo dữ liệu thật';

  @override
  String adaptiveTdeeValue(String tdee) {
    return '$tdee kcal/ngày';
  }

  @override
  String adaptiveTdeeDetails(
      String days, String intake, String weighIns, String trend) {
    return 'Từ $days ngày ghi ăn (trung bình $intake kcal) và $weighIns lần cân trong 4 tuần qua: cân nặng $trend kg/tuần.';
  }

  @override
  String adaptiveTdeeCompare(String formula) {
    return 'Công thức Mifflin-St Jeor ước tính $formula kcal.';
  }

  @override
  String adaptiveTdeeUse(String calories) {
    return 'Dùng làm mục tiêu ($calories kcal)';
  }

  @override
  String adaptiveTdeeUsed(String calories) {
    return 'Đã điền mục tiêu calo $calories kcal. Bấm Lưu hồ sơ để áp dụng.';
  }

  @override
  String adaptiveTdeeProgress(String haveDays, String days, String haveWeighIns,
      String weighIns, String span) {
    return 'Ghi ăn $haveDays/$days ngày · cân $haveWeighIns/$weighIns lần; lần cân đầu và cuối cần cách nhau từ $span ngày.';
  }

  @override
  String adaptiveTdeeNeedMore(String days, String weighIns, String span,
      String haveDays, String haveWeighIns) {
    return 'Cần thêm dữ liệu trong 4 tuần gần nhất: ghi ăn ít nhất $days ngày và cân ít nhất $weighIns lần, lần đầu và lần cuối cách nhau từ $span ngày. Hiện có $haveDays ngày ghi ăn, $haveWeighIns lần cân.';
  }

  @override
  String get adaptiveTdeeUnsure =>
      'Kết quả lệch xa công thức, có thể do có ngày ghi ăn chưa đủ. Chưa nên dùng làm mục tiêu.';

  @override
  String get adaptiveTdeeInfo =>
      'TDEE thật ≈ calo ăn trung bình − mức thay đổi cân nặng mỗi ngày × 7700 kcal/kg. Mức thay đổi lấy từ đường thẳng khớp nhất qua các lần cân trong 4 tuần. 7700 kcal cho 1 kg là con số xấp xỉ thường dùng, không đúng hẳn cho mọi người. Ngày ghi dưới 500 kcal bị coi là ghi thiếu và không tính. Đây là ước lượng, không phải chỉ định y tế.';

  @override
  String get waterTitle => 'Nước uống';

  @override
  String waterProgress(String drunk, String target) {
    return '$drunk / $target ml';
  }

  @override
  String waterGlasses(String count, String glass) {
    return '$count ly, mỗi ly $glass ml';
  }

  @override
  String get waterAdd => 'Thêm một ly';

  @override
  String get waterRemove => 'Bớt một ly';

  @override
  String get waterNote =>
      'Mục tiêu tham khảo 2 lít mỗi ngày; cần nhiều hơn khi trời nóng hoặc tập nặng.';

  @override
  String streakDays(String count) {
    return '$count ngày liên tục ghi ăn';
  }

  @override
  String get streakKeep => 'Ghi bữa hôm nay để giữ chuỗi.';

  @override
  String get streakNone => 'Ghi một bữa hôm nay để bắt đầu chuỗi ngày.';

  @override
  String get weekTitle => '7 ngày qua';

  @override
  String weekLogged(String days) {
    return 'Ghi ăn $days/7 ngày';
  }

  @override
  String weekAverage(String calories, String protein) {
    return 'Mỗi ngày có ghi: trung bình $calories kcal • $protein g protein';
  }

  @override
  String weekVsTarget(String target, String diff) {
    return 'So với mục tiêu $target kcal: $diff kcal/ngày';
  }

  @override
  String weekTraining(String days) {
    return 'Tập $days ngày';
  }

  @override
  String weekWeight(String change, String date) {
    return 'Cân nặng $change kg so với $date';
  }

  @override
  String get weekEmpty => 'Chưa có dữ liệu trong 7 ngày qua.';

  @override
  String get remindersTitle => 'Nhắc ghi bữa';

  @override
  String get remindersSwitch => 'Bật nhắc nhở';

  @override
  String get remindersDenied =>
      'Chưa được cấp quyền thông báo. Hãy bật trong Cài đặt của Android.';

  @override
  String get remindersExactHint =>
      'Nhắc có thể tới trễ vì máy chưa cho app đặt báo thức đúng giờ.';

  @override
  String get remindersExactAllow => 'Cho phép';

  @override
  String remindersChangeTime(String meal) {
    return 'Đổi giờ nhắc $meal';
  }

  @override
  String reminderNotificationTitle(String meal) {
    return '$meal: bạn đã ghi chưa?';
  }

  @override
  String get reminderNotificationBody =>
      'Mở MacroRunner để ghi món, chỉ mất vài giây.';

  @override
  String get reminderChannel => 'Nhắc ghi bữa';

  @override
  String get backupTitle => 'Sao lưu dữ liệu';

  @override
  String get backupBody =>
      'Lưu toàn bộ hồ sơ, nhật ký ăn, nước uống, cân nặng và lịch sử tập vào một file JSON để cất giữ hoặc chuyển sang máy khác.';

  @override
  String get backupExport => 'Xuất file sao lưu';

  @override
  String get backupImport => 'Khôi phục từ file';

  @override
  String get backupImportTitle => 'Khôi phục dữ liệu?';

  @override
  String get backupImportBody =>
      'Toàn bộ dữ liệu hiện có trên máy sẽ được thay bằng dữ liệu trong file. Việc này không hoàn tác được.';

  @override
  String get backupRestore => 'Khôi phục';

  @override
  String get backupRestored => 'Đã khôi phục dữ liệu.';

  @override
  String get backupInvalid =>
      'File này không phải bản sao lưu MacroRunner hợp lệ.';

  @override
  String get backupFailed => 'Không tạo được file sao lưu. Hãy thử lại.';

  @override
  String get widgetTitle => 'MacroRunner hôm nay';

  @override
  String widgetWater(String drunk, String target) {
    return 'Nước $drunk / $target L';
  }

  @override
  String widgetStreak(String count) {
    return 'Chuỗi $count ngày';
  }

  @override
  String get pickerSearch =>
      'Tìm món hoặc thứ ăn riêng (gõ không dấu cũng được)';

  @override
  String get pickerSearchComponents => 'Tìm thành phần';

  @override
  String get pickerClear => 'Xóa ô tìm';

  @override
  String get pickerNoMatch =>
      'Không tìm thấy. Thử từ khác, ví dụ \"ga\" hoặc \"com\".';

  @override
  String get pickerDishes => 'Món';

  @override
  String get pickerSingle => 'Ăn riêng một thứ';

  @override
  String pickerPer100g(String kcal) {
    return '$kcal kcal / 100 g';
  }

  @override
  String get pickerNewFood => 'Món chưa có trong danh sách…';

  @override
  String get pickerNewFoodHint =>
      'Tự nhập tên và dinh dưỡng. Nếu đang gom ảnh, ảnh được giữ để sau này dạy model món này.';

  @override
  String get collectTitle => 'Gom ảnh để dạy model';

  @override
  String get collectBody =>
      'Khi bật, mỗi lần bạn ghi một món đã quét, app giữ lại ảnh (thu nhỏ) kèm tên món bạn xác nhận. Ảnh chỉ nằm trong máy; muốn dùng để train thì bấm Xuất rồi đưa file zip lên Drive.';

  @override
  String get collectSwitch => 'Giữ ảnh khi ghi món đã quét';

  @override
  String collectStats(String photos, String size) {
    return 'Đã gom $photos ảnh · $size MB';
  }

  @override
  String get collectEmpty => 'Chưa có ảnh nào.';

  @override
  String get collectExport => 'Xuất ảnh đã gom (zip)';

  @override
  String get collectExportFailed => 'Không xuất được ảnh. Hãy thử lại.';

  @override
  String get collectDelete => 'Xóa ảnh đã gom';

  @override
  String get collectDeleteTitle => 'Xóa toàn bộ ảnh đã gom?';

  @override
  String get collectDeleteBody =>
      'Ảnh đã xóa không lấy lại được. Nhật ký ăn không bị ảnh hưởng.';

  @override
  String get collectDeleted => 'Đã xóa ảnh đã gom.';

  @override
  String get waterRemindersTitle => 'Nhắc uống nước';

  @override
  String waterRemindersBody(String goal) {
    return 'Mỗi lần nhắc là một câu ngẫu nhiên. Hôm nào đã uống đủ $goal thì app thôi nhắc.';
  }

  @override
  String get waterRemindersSwitch => 'Bật nhắc uống nước';

  @override
  String get waterRemindersEvery => 'Nhắc mỗi';

  @override
  String waterRemindersHours(String hours) {
    return '$hours tiếng';
  }

  @override
  String get waterRemindersFrom => 'Từ';

  @override
  String get waterRemindersTo => 'Đến';

  @override
  String get waterRemindersBadWindow => 'Giờ kết thúc phải sau giờ bắt đầu.';

  @override
  String get waterReminderChannel => 'Nhắc uống nước';

  @override
  String get waterReminder1Title => 'Tới giờ uống nước 💧';

  @override
  String get waterReminder1Body => 'Một ly nước bây giờ giúp bạn tỉnh táo hơn.';

  @override
  String get waterReminder2Title => 'Hôm nay uống đủ nước chưa?';

  @override
  String get waterReminder2Body => 'Mở MacroRunner để ghi lại ly vừa uống.';

  @override
  String get waterReminder3Title => 'Nạp nước thôi';

  @override
  String get waterReminder3Body => 'Tập luyện hiệu quả hơn khi cơ thể đủ nước.';

  @override
  String get waterReminder4Title => 'Đừng đợi khát mới uống';

  @override
  String get waterReminder4Body =>
      'Khát nghĩa là cơ thể đã hơi thiếu nước rồi.';

  @override
  String get waterReminder5Title => 'Một ly nước nhé';

  @override
  String get waterReminder5Body =>
      'Đứng dậy rót một ly, rồi quay lại việc đang làm.';

  @override
  String get infoTooltip => 'Giải thích';

  @override
  String diaryDishSummary(String count, String calories, String protein) {
    return '$count thành phần • $calories kcal • $protein g protein';
  }

  @override
  String get gaugeLeftLabel => 'kcal còn lại';

  @override
  String get gaugeOverLabel => 'kcal vượt mục tiêu';

  @override
  String get gaugeEatenLabel => 'kcal đã ăn';

  @override
  String get macroCarbs => 'Carb';

  @override
  String get macroProtein => 'Protein';

  @override
  String get macroFat => 'Béo';

  @override
  String streakBadge(String days) {
    return '$days ngày';
  }

  @override
  String get macroInfoTitle => 'Mục tiêu carb và chất béo';

  @override
  String get macroInfo =>
      'Mục tiêu calo và protein lấy từ Hồ sơ. Mục tiêu carb và chất béo là ước lượng: chất béo chiếm 30% calo (9 kcal mỗi gam), carb là phần calo còn lại sau protein và chất béo (4 kcal mỗi gam). 30% nằm giữa khoảng khuyến nghị cho người lớn: chất béo 20–35%, carb 45–65% năng lượng (Institute of Medicine, Dietary Reference Intakes, 2005). Chip C/P/B cho biết phần năng lượng đã ăn đến từ mỗi loại.';

  @override
  String waterGlassSemantics(String n, String total) {
    return 'Ly $n trên $total';
  }

  @override
  String get variantGroupChicken => 'Gà';

  @override
  String get variantGroupPork => 'Heo';

  @override
  String get variantGroupBeef => 'Bò';

  @override
  String get variantGroupEggs => 'Trứng';

  @override
  String get variantGroupFish => 'Cá';

  @override
  String get variantGroupStarch => 'Cơm & tinh bột';

  @override
  String get variantSkinOff => 'Bỏ da';

  @override
  String get variantSkinOn => 'Cả da';

  @override
  String get variantPart => 'Phần';

  @override
  String get variantSkin => 'Da';

  @override
  String get variantStyle => 'Cách nấu';

  @override
  String get variantChoose => 'Chọn';

  @override
  String variantTitle(String group) {
    return '$group: phần và cách nấu';
  }

  @override
  String variantPer100g(String kcal, String protein) {
    return '$kcal kcal • $protein g protein mỗi 100 g';
  }

  @override
  String get variantPickHint => 'Chọn theo phần và cách nấu';

  @override
  String get scanRefine => 'Chọn phần và cách nấu';

  @override
  String scanDetectedPlate(int count) {
    return 'Đĩa có $count món';
  }

  @override
  String get scanDetectedHint => 'Mỗi món trên đĩa một dòng bên dưới.';

  @override
  String get scanDetectedOneHint =>
      'Món nào còn thiếu thì bấm Thêm thành phần.';

  @override
  String scanBoxesLabel(String foods) {
    return 'Ảnh có khung quanh các món tìm thấy: $foods';
  }

  @override
  String detectorClassName(String code) {
    String _temp0 = intl.Intl.selectLogic(
      code,
      {
        'com': 'Cơm',
        'bun': 'Bún',
        'mi': 'Mì',
        'banh_mi_o': 'Bánh mì',
        'ga': 'Gà',
        'thit_kho': 'Thịt kho',
        'thit_nuong': 'Thịt nướng',
        'heo': 'Heo',
        'bo': 'Bò',
        'ca': 'Cá',
        'tom': 'Tôm',
        'muc': 'Mực',
        'trung': 'Trứng',
        'dau_hu': 'Đậu hũ',
        'cha': 'Chả',
        'cha_gio': 'Chả giò',
        'rau': 'Rau',
        'dua_leo_ca_chua': 'Dưa leo, cà chua',
        'do_chua': 'Đồ chua',
        'khoai_tay_chien': 'Khoai tây chiên',
        'canh': 'Canh',
        'other': 'Món',
      },
    );
    return '$_temp0';
  }

  @override
  String get scanAskingOnline => 'Đang hỏi model online (dev test)…';

  @override
  String get scanUseOffline => 'Dùng kết quả trên máy';

  @override
  String scanOnlineFailed(String reason) {
    String _temp0 = intl.Intl.selectLogic(
      reason,
      {
        'offline': 'Không có mạng, đã dùng nhận diện trên máy.',
        'timeout': 'Model online trả lời quá lâu, đã dùng nhận diện trên máy.',
        'busy': 'Model online đang quá tải, đã dùng nhận diện trên máy.',
        'quota': 'Model online hết lượt, đã dùng nhận diện trên máy.',
        'refused': 'Claude từ chối ảnh này, đã dùng nhận diện trên máy.',
        'other': 'Model online bị lỗi, đã dùng nhận diện trên máy.',
      },
    );
    return '$_temp0';
  }

  @override
  String scanOnlinePlate(int count, String model) {
    return '$model thấy $count món';
  }

  @override
  String scanOnlineHint(String model) {
    return '$model (dev test) nhận ra các món này.';
  }

  @override
  String scanOnlineHintUnmeasured(String model) {
    return '$model (dev test, chưa đo) nhận ra các món này.';
  }

  @override
  String scanOnlineFellBack(String asked, String model) {
    return '$asked không trả lời được, nên $model (dev test) nhận ra các món này.';
  }

  @override
  String scanGeminiEstimate(String grams) {
    return 'Dùng số gam AI đoán: $grams g (chưa kiểm chứng)';
  }

  @override
  String scanOnlineOthers(String names) {
    return 'AI còn thấy (app chưa có dữ liệu): $names';
  }

  @override
  String get onlineTitle => 'Nhận diện online (dev test)';

  @override
  String get onlineSwitch => 'Gửi ảnh cho model online khi quét';

  @override
  String get onlineNote =>
      'Mất mạng hay model online lỗi thì app dùng nhận diện trên máy.';

  @override
  String get onlineKeyLabel => 'Khoá Gemini API';

  @override
  String get onlineKeySave => 'Lưu khoá';

  @override
  String onlineKeySaved(String ending) {
    return 'Đã lưu khoá …$ending';
  }

  @override
  String get onlineKeyRemove => 'Xoá khoá';

  @override
  String get onlineKeyInvalid =>
      'Khoá không đúng dạng: khoá Gemini bắt đầu bằng AIza và dài 39 ký tự.';

  @override
  String get onlineKeyNote =>
      'Dán khoá lấy từ Google AI Studio. Khoá chỉ lưu trên máy này, được Android mã hoá, không nằm trong file APK.';

  @override
  String get onlineClaudeKeyLabel => 'Khoá Claude API';

  @override
  String get onlineClaudeKeyInvalid =>
      'Khoá không đúng dạng: khoá Claude bắt đầu bằng sk-ant-.';

  @override
  String get onlineClaudeKeyNote =>
      'Dán khoá lấy từ Claude Console. Khoá chỉ lưu trên máy này, được Android mã hoá, tách riêng khoá Gemini, không nằm trong file APK.';

  @override
  String onlineNeedsKey(String provider) {
    String _temp0 = intl.Intl.selectLogic(
      provider,
      {
        'anthropic': 'Model này cần khoá Claude.',
        'other': 'Model này cần khoá Gemini.',
      },
    );
    return '$_temp0';
  }

  @override
  String get onlineBody =>
      'Bản thử nghiệm, dùng khoá API của nhóm. Khi bật, mỗi lần quét app gửi ảnh món ăn tới model đã chọn: Gemini của Google hoặc Claude của Anthropic. Model chỉ cho biết trên đĩa có món gì và đoán số gam; kcal và macro vẫn lấy từ dữ liệu có nguồn của app. Trên bộ ảnh thử, Gemini Lite 3.5 nhận ra 76,5% món, nhận diện trên máy 56,4%; các model khác chưa đo.';

  @override
  String get onlineConsentTitle => 'Gửi ảnh lên dịch vụ AI?';

  @override
  String get onlineConsentBody =>
      'Mỗi lần quét, ảnh món ăn được gửi tới model đã chọn để nhận món: Gemini của Google hoặc Claude của Anthropic. Ảnh đã được thu nhỏ và bỏ vị trí, thông tin máy chụp; app không gửi gì khác. Với Gemini, bản dev test dùng gói miễn phí, nên Google có thể dùng ảnh để cải thiện sản phẩm của họ. Tắt lúc nào cũng được trong Cài đặt.';

  @override
  String get onlineConsentAccept => 'Đồng ý gửi';

  @override
  String get onlineModelLabel => 'Model';

  @override
  String get onlineTitleWeb => 'Nhận diện món bằng AI';

  @override
  String get onlineBodyWeb =>
      'Khi bật, mỗi lần quét app gửi ảnh món ăn qua máy chủ của nhóm tới model đã chọn: Gemini của Google hoặc Claude của Anthropic. Model chỉ cho biết trên đĩa có món gì và đoán số gam; kcal và macro vẫn lấy từ dữ liệu có nguồn của app. Trên bộ ảnh thử, Gemini Lite 3.5 nhận ra 76,5% món; Claude Haiku chưa đo. Bản web không có nhận diện trên máy: tắt AI thì chọn món bằng tay.';

  @override
  String get onlineConsentBodyWeb =>
      'Mỗi lần quét, ảnh món ăn được gửi qua máy chủ của nhóm tới model đã chọn để nhận món: Gemini của Google hoặc Claude của Anthropic. Ảnh đã được thu nhỏ và bỏ vị trí, thông tin máy chụp; app không gửi nhật ký hay hồ sơ của bạn. Gemini dùng gói miễn phí, nên Google có thể dùng ảnh để cải thiện sản phẩm của họ. Tắt lúc nào cũng được trong Cài đặt.';

  @override
  String get onlineInviteLabel => 'Mã mời';

  @override
  String get onlineInviteSave => 'Lưu mã';

  @override
  String onlineInviteSaved(String ending) {
    return 'Đã lưu mã …$ending';
  }

  @override
  String get onlineInviteRemove => 'Xóa mã';

  @override
  String get onlineInviteNote =>
      'Nhập mã mời do người gửi link đưa cho bạn. Mã chỉ lưu trong trình duyệt này.';

  @override
  String scanOnlineFailedWeb(String reason) {
    String _temp0 = intl.Intl.selectLogic(
      reason,
      {
        'offline': 'Không có mạng, hãy chọn món bằng tay.',
        'timeout': 'AI trả lời quá lâu, hãy chọn món bằng tay.',
        'busy': 'AI đang quá tải, hãy chọn món bằng tay.',
        'quota': 'Hôm nay đã hết lượt quét bằng AI, hãy chọn món bằng tay.',
        'refused': 'Claude từ chối ảnh này, hãy chọn món bằng tay.',
        'invite': 'Mã mời không đúng, hãy kiểm tra trong Cài đặt.',
        'other': 'AI bị lỗi, hãy chọn món bằng tay.',
      },
    );
    return '$_temp0';
  }

  @override
  String scanOnlineHintWeb(String model) {
    return '$model nhận ra các món này.';
  }

  @override
  String scanOnlineHintUnmeasuredWeb(String model) {
    return '$model nhận ra các món này (chưa đo độ chính xác).';
  }

  @override
  String get scanAiOffWeb =>
      'Bật \"Nhận diện món bằng AI\" trong Cài đặt để app tự nhận món. Tạm thời bạn chọn món sau khi chụp.';

  @override
  String get scanSkipAiWeb => 'Bỏ qua, chọn món bằng tay';

  @override
  String get onlineNoteWeb => 'Mất mạng hay AI lỗi thì bạn chọn món bằng tay.';

  @override
  String get scanAskingOnlineWeb => 'Đang hỏi AI…';

  @override
  String get scanAiOffResultWeb =>
      'Bật \"Nhận diện món bằng AI\" trong Cài đặt để app tự nhận món. Giờ hãy chọn món bằng tay.';

  @override
  String get onlineSwitchWeb => 'Dùng AI để nhận món khi quét';

  @override
  String onlineUnmeasuredNoteWeb(String model) {
    return '$model chưa được đo trên bộ ảnh thử.';
  }
}
